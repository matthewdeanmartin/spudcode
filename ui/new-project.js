'use strict';
const NewProject={setup(){
  const all=ref([]),selected=ref(null),filter=ref(''),env=ref(destination.value.params.env==='browser'?'browser':'all'),language=ref(''),name=ref(''),shell=ref('tools');
  const prompt=ref(''),examples=ref(''),error=ref(''),busy=ref(false),editing=ref(false);
  const choose=t=>{
    selected.value=t;error.value='';
    editing.value=!!t?.editable&&(!t.available||env.value==='workspace');
    shell.value=t?.target==='page'?'ui':'tools';
    prompt.value=t?.spec?.prompt||'';
    examples.value=JSON.stringify(t?.spec?.examples);
  };
  const visible=Vue.computed(()=>all.value.filter(t=>
    (env.value==='all'||env.value===t.env||env.value==='workspace'&&t.editable)&&
    (!language.value||language.value===t.language)&&
    [t.title,t.description,t.language,t.environment,t.guide].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase())));
  Vue.watch(visible,list=>choose(list.includes(selected.value)?selected.value:list[0]));
  onMounted(async()=>{
    try{all.value=(await api('project-types')).items}catch(e){error.value=e.message}
  });
  async function create(){
    busy.value=true;error.value='';
    const t=selected.value;
    try{
      const spec=t.spec?{prompt:prompt.value,examples:JSON.parse(examples.value)}:undefined;
      await api('switch',{id:t.id,name:name.value.trim(),environment:editing.value?'workspace':t.env,spec,shell:shell.value});
      await refreshContext();go('workspace');
    }catch(e){error.value=e instanceof SyntaxError?'Provide JSON pairs of input and expected output.':e.message}
    finally{busy.value=false}
  }
  function detail(t){
    const edit=editing.value;
    return h('section',{class:'typeDetail','aria-label':'Template details'},[
      h('h2',t.title),h('p',t.guide||t.description),
      t.editable&&t.available?h('label',['Agent environment ',h('select',{value:edit?'workspace':'sandbox',onChange:e=>editing.value=e.target.value==='workspace'},[
        h('option',{value:'sandbox'},'Docker · Linux'),h('option',{value:'workspace'},'Edit only')])]):h('strong',edit?'Edit only':t.environment),
      !t.available?h('p',{class:'warning'},t.install||'Docker execution is unavailable on this server. '+(edit?'You can still edit the source.':'Start a Docker workspace to create this project.')):null,
      h('dl',Object.entries({'Starter files':Object.keys(t.files).join(', ')||'None',Tools:edit?'File editing':t.tools,
        Checks:edit?'Requires Docker':t.checks,Export:t.export}).flatMap(([k,v])=>[h('dt',k),h('dd',v)])),
      t.target&&!t.bash?h('p','Optional Bash tools are included with make web.'):t.target?dropdown('Agent tools',shell,[['tools','File tools and checks'],['bash','Include Bash'],
        ...t.target!=='docker'?[['probes','Bash with Python and JavaScript snippets']]:[],
        ...t.target==='page'?[['ui','Layout inspection'],['vision','Layout inspection with screenshots']]:[]]):null,
      shell.value==='vision'?h('p','Inspection sends screenshots to the selected model. Choose one that accepts images.'):null,
      t.spec?[
        h('label',['Function task',h('textarea',{rows:2,value:prompt.value,onInput:e=>prompt.value=e.target.value})]),
        h('label',['Examples · JSON pairs of input and expected result',h('input',{value:examples.value,onInput:e=>examples.value=e.target.value})])
      ]:null,
      h('label',{for:'new-name'},'Project name'),
      h('input',{id:'new-name',value:name.value,maxlength:60,onInput:e=>name.value=e.target.value}),
      button('Create project',create,busy.value||!name.value.trim()||!t.available&&!edit),
      error.value?h('p',{class:'error',role:'alert'},error.value):null,
      Object.keys(t.files).length?h('details',{key:t.id},[h('summary','Review starter source'),...Object.entries(t.files).flatMap(([path,content])=>[h('strong',path),h('pre',content)])]):null
    ]);
  }
  return ()=>panel('New project',[
    h('div',{class:'toolPanel typeFilters'},[
      link('projects','All projects'),
      h('input',{type:'search','aria-label':'Search templates',placeholder:'Search templates',value:filter.value,onInput:e=>filter.value=e.target.value}),
      dropdown('Environment',env,[['all','All'],['browser','In browser'],['sandbox','Docker'],['workspace','Edit only'],['conversation','Conversation only']]),
      dropdown('Language',language,[['','All'],...[...new Set(all.value.map(t=>t.language))].map(l=>[l,l])])
    ]),
    !selected.value?h('p',error.value||'No matching templates.'):h('div',{class:'typePicker'},[
      h('section',{'aria-label':'Templates',class:'typeList'},visible.value.map(t=>h('button',{type:'button',key:t.id,
        'aria-pressed':selected.value===t,onClick:()=>choose(t)},[
        h('strong',t.title),h('span',t.environment+(t.available?'':' · unavailable')+(t.editable?' · Edit only available':'')),
        h('small',t.description)
      ]))),detail(selected.value)
    ])
  ]);
}};
