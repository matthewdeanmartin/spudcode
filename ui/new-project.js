'use strict';
const WorkflowPicker={props:['label','value','disabled','agent','scripts','investigate','tdd','browser','modular','methods'],emits:['change'],setup(props,{emit}){
  const open=ref(false);
  return ()=>{
    const items=[
      ['guided','Guided checks','The model chooses its steps. SpudCode can run checks during editing and suggest fixes.'],
      ...props.methods?[
        ['guided:acceptance','Acceptance test-driven development','Start from examples. Skip implementation if every approved example already passes.'],
        ['guided:behavior','Behavior-driven development','Translate your examples or recorded actions into journeys. Useful for interactive sites.'],
        ['guided:contract','Design by contract','Separate ordinary inputs and exceptional cases. Useful for calculations and validation.'],
        ['guided:characterize','Characterization and refactoring','Track existing passing behavior during a change. Use this for existing code.'],
        ['guided:cleanroom','Cleanroom','Spend an extra model request on independent sample checks. These never change your grade.']
      ]:[],
      ...(props.tdd?[['tdd','Test first (TDD)','Change a test first, demonstrate a failing assertion, then implement the fix.']]:[]),
      ...(props.investigate?[['investigate','Investigate · no saved edits','Inspect the project and answer questions. Changes cannot be saved.']]:[]),
      ...(props.agent?[['agent','Unguided Agent, bounded tools','The model chooses when to inspect, edit, run project checks and finish. It cannot issue shell commands or run separate scripts. Project code and tests can still execute in the sandbox.']]:[]),
      ...(props.scripts?[['agent-scripts','Unguided Agent, tools and scripts','Adds arbitrary scripts in the sandbox. '+
        (props.modular?'Use transform to save several files from one JavaScript helper. Use run_js for read-only calculations.':
          (props.browser?'Run JavaScript calculations with run_js in a disposable browser worker.':'Each command starts from a fresh Docker copy.')+
          ' Only file tools save project changes.')]]:[])
    ];
    return h('div',{class:'workflowPicker'},[
      props.methods?h('label',[props.label,formControl('select',{'aria-label':props.label,value:props.value,disabled:props.disabled,onChange:e=>emit('change',e.target.value)},
        ['Guided','Investigation and autonomous work'].map((label,i)=>h('optgroup',{label},items.filter(([v])=>v.startsWith('guided')===!i).map(([value,title])=>h('option',{value},title))))) ]):
        choice(props.label,props.value,items,v=>emit('change',v),{disabled:props.disabled}),
      h('span',{class:'stepHelp'},[actionButton('i',()=>open.value=true,{'aria-label':'About workflows','aria-haspopup':'dialog'})]),
      open.value?modal('Choose a workflow',()=>open.value=false,[
        h('dl',items.flatMap(([,label,text])=>[h('dt',[h('strong',label)]),h('dd',text)])),
        props.agent?h('p','Unguided modes use tool calls even with a whole-file preset. Time and tool limits still apply. After edits, available checks run when the model answers. It gets no automatic retry.'):null
      ]):null
    ]);
  };
}};
// Keep JSON values typed. A string like "42" is different from the number 42.
function functionDraft(spec,workflow='guided',json=false){
  const rows=spec.examples.map(([input,output])=>[JSON.stringify(input),JSON.stringify(output)]);
  return {prompt:spec.prompt,workflow,rows,json,raw:JSON.stringify(spec.examples),error:''};
}
function readFunction(d){
  function parse(value,label){
    try{return JSON.parse(value)}catch{throw Error(label+' must be valid JSON. Put quotes around strings.')}
  }
  const examples=d.json?parse(d.raw,'Examples'):d.rows.map(([input,output],i)=>[
    parse(input,'Input '+(i+1)),parse(output,'Expected output '+(i+1))
  ]);
  if(!Array.isArray(examples)||!examples.length||examples.some(row=>!Array.isArray(row)||row.length!==2))
    throw Error('Provide at least one pair of input and expected output, such as [[2,4]].');
  return {prompt:d.prompt,examples};
}
function functionFields(d,target,extras={},methods=true){
  function toggle(){
    try{
      const {examples}=readFunction(d);
      Object.assign(d,functionDraft({prompt:d.prompt,examples},d.workflow,!d.json));
    }catch(e){d.error=e.message}
  }
  return h('div',{class:'functionFields'},[
    h('label',['Function task',formControl('textarea',{rows:2,value:d.prompt,onInput:e=>d.prompt=e.target.value})]),
    toolPanel('',[h('strong','Examples'),
      button(d.json?'Edit as rows':'Edit as JSON',toggle,false,'usa-button--unstyled')]),
    h('small',target==='wasm'?'Each input is an array of three 32-bit integers. The output is one 32-bit integer.':
      'Use JSON values. Put quotes around text, such as "hello".'),
    d.json?formControl('textarea',{'aria-label':'Examples · JSON pairs of input and expected result',rows:3,value:d.raw,onInput:e=>d.raw=e.target.value}):[
      h('div',{class:'pairRow'},[h('strong','Input'),h('strong','Expected output')]),
      ...d.rows.map((row,i)=>h('div',{class:'pairRow'},[
        ...row.map((value,k)=>formControl('input',{'aria-label':(k?'Expected output ':'Input ')+(i+1),value,onInput:e=>row[k]=e.target.value})),
        h('button',{type:'button',class:'usa-button usa-button--unstyled','aria-label':'Remove example '+(i+1),disabled:d.rows.length===1,onClick:()=>d.rows.splice(i,1)},'Remove')
      ])),
      button('Add example',()=>d.rows.push(['','']),false,'usa-button--unstyled')
    ],
    feedback(d.error),
    h(WorkflowPicker,{methods,label:'Workflow for new sessions',value:d.workflow,onChange:v=>d.workflow=v,
      agent:true,investigate:true,browser:target!=='docker',scripts:target!=='docker'})
  ]);
}
const NewProject={setup(){
  const {params}=destination.value,temporary=params.temporary==='1';
  let tempId=context.value.tempId;
  const all=ref([]),selected=ref(null),filter=ref(''),env=ref(params.env==='browser'?params.env:'all'),language=ref(''),name=ref(''),shell=ref('tools');
  const workflow=ref('guided');
  const draft=ref(null),error=ref(''),busy=ref(false),editing=ref(false);
  const choose=t=>{
    selected.value=t;error.value='';workflow.value='guided';
    editing.value=!!t?.editable&&(!t.available||env.value==='workspace');
    shell.value=t?.target==='page'?'ui':'tools';
    draft.value=t?.spec?functionDraft(t.spec,'guided',true):null;
  };
  const visible=Vue.computed(()=>all.value.filter(t=>
    (env.value==='all'||env.value===t.env||env.value==='workspace'&&t.editable)&&
    (!language.value||language.value===t.language)&&
    [t.title,t.description,t.language,t.environment,t.guide].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase())));
  Vue.watch(visible,list=>choose(list.includes(selected.value)?selected.value:list[0]));
  onMounted(async()=>{
    try{
      if(temporary&&!tempId)tempId=(await api('state')).tempId;
      all.value=(await api('project-types')).items.filter(t=>t.env==='conversation'||t.env==='browser'&&!['wasm','docker'].includes(t.target));
    }catch(e){error.value=e.message}
  });
  async function create(){
    busy.value=true;error.value='';
    const t=selected.value;
    try{
      const spec=t.spec?readFunction(draft.value):undefined;
      await api('switch',{id:t.id,...(temporary?{temporary,tempId}:{name:name.value.trim()}),environment:editing.value?'workspace':t.env,spec,workflow:draft.value?.workflow||workflow.value,shell:shell.value});
      await refreshContext();go('workspace');
    }catch(e){error.value=e.message}
    finally{busy.value=false}
  }
  function detail(t){
    const edit=editing.value,unguided=['agent','agent-scripts'].includes(draft.value?.workflow||workflow.value);
    return h('section',{class:'typeDetail','aria-label':'Template details'},[
      h('h2',t.title),h('p',t.guide||t.description),
      h('strong',{class:'execution'},t.environment),
      !t.available?feedback(t.install||'Install the browser runtime to use this project.','warning'):null,
      h('dl',Object.entries({'Starter files':Object.keys(t.files).join(', ')||'None',Tools:edit?'File editing':t.tools,
        Checks:t.checks,Export:t.export}).flatMap(([k,v])=>[h('dt',k),h('dd',v)])),
      (draft.value?.workflow||workflow.value)==='agent'||(draft.value?.workflow||workflow.value)==='investigate'?null:t.target&&t.bash?h('div',[dropdown('Agent tools',shell,[['tools',unguided?'File tools and JavaScript':'File tools and checks'],['bash','Browser Bash (simulated)'],
        ['probes','Browser Bash with Python and JavaScript snippets'],
        ...t.target==='page'?[['ui','Layout inspection'],['vision','Layout inspection with screenshots']]:[]]),infoTip('About browser tools','Browser Bash uses a virtual filesystem in a browser worker. Scratch changes stay in the task. Use file tools to save edits. Snippets support limited node -e and python3 -c commands. No host shell or PowerShell.')]):null,
      shell.value==='vision'?h('p','Inspection sends screenshots to the selected model. Choose one that accepts images.'):null,
      t.spec?functionFields(draft.value,t.target,context.value.extras):t.env!=='conversation'?h(WorkflowPicker,{
        methods:t.env==='browser',label:'Workflow',value:workflow.value,modular:t.task==='modular',onChange:v=>workflow.value=v,agent:true,investigate:true,
        tdd:!edit&&t.env==='sandbox'&&['python','javascript'].includes(t.stack),browser:t.env==='browser',
        scripts:!edit&&t.env==='browser'
      }):null,
      temporary?h('p','This workspace is temporary. Save it to a project before closing the server.'):h('label',{for:'new-name'},'Project name'),
      temporary?null:formControl('input',{id:'new-name',value:name.value,maxlength:60,onInput:e=>name.value=e.target.value}),
      button(temporary?'Start workspace':'Create project',create,busy.value||(!temporary&&!name.value.trim())||!t.available&&!edit),
      feedback(error.value),
      Object.keys(t.files).length?disclosure('Review starter source',[...Object.entries(t.files).flatMap(([path,content])=>[h('strong',path),h('pre',content)])],{key:t.id,level:3}):null
    ]);
  }
  return ()=>panel(temporary?'Choose a temporary workspace':'New project',[
    toolPanel('typeFilters',[
      link('projects','All projects'),
      h('a',{target:'_blank',rel:'noopener',href:'./docs/author-projects.html'},'Project authoring guide'),
      formControl('input',{type:'search','aria-label':'Search templates',placeholder:'Search templates',value:filter.value,onInput:e=>filter.value=e.target.value}),
      dropdown('Environment',env,[['all','All'],['browser','In browser'],['conversation','Conversation only']]),
      dropdown('Language',language,[['','All'],...[...new Set(all.value.map(t=>t.language))].map(l=>[l,l])])
    ]),
    !selected.value?feedback(error.value)||h('p','No matching templates.'):h('div',{class:'typePicker'},[
      h('section',{'aria-label':'Templates',class:'typeList'},visible.value.map(t=>h('button',{type:'button',key:t.id,
        'aria-pressed':selected.value===t,onClick:()=>choose(t)},[
        h('strong',t.title),h('span',{class:t.env==='browser'?'execution':''},t.environment+(t.available?'':' · unavailable')),
        h('small',t.description)
      ]))),detail(selected.value)
    ])
  ]);
}};
