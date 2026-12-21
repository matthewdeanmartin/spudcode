'use strict';
const savingProject=ref(false);
const SaveWork={props:['state','disabled'],setup(props){
  const dialog=ref(null),list=ref([]),target=ref(''),title=ref(''),error=ref(''),working=ref(false);
  async function show(){
    target.value='';title.value='';error.value='';
    dialog.value.showModal();
    try{list.value=(await api('projects')).items.filter(p=>!p.invalid)}catch(e){error.value=e.message}
  }
  async function save(){
    working.value=true;error.value='';
    const s=props.state;
    try{
      if(!s.sessionLinks){
        const trace=await api('transcript');
        downloadSession({format:'spud-session-v1',title:'Temporary session',events:trace.events},true);
      }
      savingProject.value=route.value==='workspace';
      if(target.value)await api('attach',{name:target.value,title:title.value,tempId:s.tempId});
      else await api('name',{name:title.value,tempId:s.tempId});
      dialog.value.close();
      if(route.value!=='workspace')go('workspace');
      else await refreshContext();
    }catch(e){savingProject.value=false;error.value=e.message}finally{working.value=false}
  }
  return ()=>{
    const s=props.state;
    if(s.name||!s.library||s.canSave===false||s.mode==='draft')return null;
    return h('div',[
      button('Save to project',show,props.disabled||working.value),
      dialogFrame('Save to project',[
        h('h2','Save to project'),
        s.sessionLinks?h('p','Save this conversation and its files together. Saving a new project also preserves revision history.'):
          feedback('This older server can only save files. Saving also downloads the available conversation as X-ray JSON. Keep the download before restarting.','warning'),
        !s.runtime&&!(s.temporarySessions>1)&&list.value.length&&s.sessionLinks?h('label',['Destination',formControl('select',{value:target.value,onChange:e=>target.value=e.target.value},[
          h('option',{value:''},'New project'),...list.value.map(p=>h('option',{value:p.name},p.name))
        ])]):null,
        target.value?h('p','Add a new session. Compatible files are added without replacing existing files. Conflicting names stop the save.'):null,
        h('label',[target.value?'Session title':'New project name',formControl('input',{value:title.value,onInput:e=>title.value=e.target.value})]),
        feedback(error.value),
        h('div',{class:'presets'},[button(target.value?'Attach session':'Save project',save,working.value||!title.value.trim()),
          button('Cancel',()=>dialog.value.close(),working.value,'usa-button--outline')])
      ],{element:dialog})
    ]);
  };
}};
const ProjectSummary={setup(){
  const entry=destination.value,name=entry.project,data=ref(null),error=ref(''),message=ref(''),preview=ref(null),working=ref(false);
  const path='projects/'+encodeURIComponent(name);
  const tab=!demoSite&&['task','instructions','execution','models','git'].includes(entry.params.tab)?entry.params.tab:'overview';
  const skill=ref(null),skillText=ref(''),origin=ref('');
  async function showSkill(input,from){
    skill.value=await api('skill-pack',input);
    skillText.value=skill.value.source;
    origin.value=from;
  }
  async function loadSkill(event){
    const input=event.target,list=Array.from(input.files);input.value='';
    if(!list.length)return;
    if(list.length>32||list.reduce((n,file)=>n+file.size,0)>70000)throw Error('Select a skill up to 64 KiB and 32 files.');
    const files={};
    for(const file of list){
      const path=file.webkitRelativePath?.split('/').slice(1).join('/')||file.name;
      if(Object.hasOwn(files,path)||path==='__proto__')throw Error('Invalid file name.');
      files[path]=btoa(Array.from(new Uint8Array(await file.arrayBuffer()),b=>String.fromCharCode(b)).join(''));
    }
    await showSkill(list.length===1&&/\.zip$/i.test(list[0].name)?{action:'unpack',zip:Object.values(files)[0]}:{files},list[0].webkitRelativePath||list[0].name);
  }
  async function exportSkill(){
    const {zip}=await api('skill-pack',{action:'pack',files:skill.value.files,source:skillText.value});
    downloadArtifact(skill.value.name+'.zip',Uint8Array.from(atob(zip),c=>c.charCodeAt(0)),'application/zip');
  }
  const destinationName=ref('');
  const draft=ref(null),options=ref({}),usePreferred=ref(false);
  const reload=async()=>{
    const item=await api('project',{name});
    data.value=item;
    if(item.runtime?.task==='custom')draft.value=functionDraft(item.runtime.spec,item.options?.workflow);
    options.value={...(item.runtime&&item.runtime.target!=='docker'?{browser:{...item.options?.browser}}:{}),presetId:item.options?.presetId||'',editingMode:item.options?.editingMode||'',teach:!!item.options?.teach,instructions:item.options?.instructions||'',preferred:item.options?.preferred||null,editOnly:!!item.options?.editOnly};
    usePreferred.value=!!options.value.preferred;
    if(tab==='instructions'&&options.value.browser?.skill)await showSkill({files:options.value.browser.skill},'Saved project package');
  };
  async function act(fn){
    working.value=true;error.value=message.value='';
    try{await fn()}catch(e){error.value=e.message}finally{working.value=false}
  }
  const payload=()=>({name,token:data.value.token,options:options.value});
  async function inspect(){preview.value=await api('project-prompt',payload())}
  onMounted(()=>act(async()=>{await reload();if(tab==='instructions')await inspect()}));
  async function save(){
    if(tab==='models'&&usePreferred.value&&!options.value.preferred)throw Error('Choose an available model first.');
    if(tab==='task'){
      await api('project-spec',{name,token:data.value.token,spec:readFunction(draft.value),workflow:draft.value.workflow});
      await reload();await refreshContext();
      message.value='Saved. All sessions use the new examples on their next turn. Run checks to verify the current files.';
      return;
    }
    await api('project-settings',payload());
    await reload();await refreshContext();
    if(tab==='instructions')await inspect();
    message.value='Project settings saved.';
  }
  function open(){
    act(async()=>{
      if((await api('state')).name!==name)await api('switch',{name,open:true});
      go('workspace');
    });
  }
  const reviewGit=ref(null),remote=ref(''),commitText=ref(''),included=ref([]),approved=ref(false);
  async function git(action){
    const r=await api('project-git',{action,name,projectToken:data.value.token,paths:included.value,token:reviewGit.value?.token,
      id:reviewGit.value?.parent,message:commitText.value,remote:remote.value});
    approved.value=false;
    if(action==='status')reviewGit.value=r;
    else if(action==='commit'){
      await git('status');
      message.value='Committed locally '+r.id;
    }else message.value='Pushed '+r.id+' to '+r.branch;
  }
  function settings(d){
    const o=options.value;
    if(tab==='task'&&!draft.value)return h('p','This project has no custom function task.');

    return h('section',{class:'projectOptions'},[
      tab==='git'?[
        h('h2','Project Git history'),
        h('p','The local repository has a dedicated branch with independent history. Select the full snapshot. Omitted paths are removed from the next commit. Your other checkouts stay untouched.'),
        ...Object.keys(d.files).map(p=>h('label',[formControl('input',{type:'checkbox',checked:included.value.includes(p),onChange:e=>{
          reviewGit.value=null;included.value=e.target.checked?[...included.value,p]:included.value.filter(k=>k!==p);
        }}),p])),
        button('Review snapshot',()=>act(()=>git('status')),working.value||!included.value.length),
        reviewGit.value?h('div',[
          h('p',reviewGit.value.branch+' · '+(reviewGit.value.parent||'No commits yet')),
          h('pre',reviewGit.value.diff),
          ...reviewGit.value.review.findings.map(f=>feedback(f.path+' · '+f.line+' · '+f.message,'warning')),
          h('label',['Commit message',formControl('input',{value:commitText.value,onInput:e=>commitText.value=e.target.value})]),
          button('Commit locally',()=>act(()=>git('commit')),working.value||!commitText.value.trim()||reviewGit.value.review.blocked||reviewGit.value.diff==='No changes'),
          reviewGit.value.parent&&reviewGit.value.diff==='No changes'?h('div',[
            h('label',['HTTPS repository URL',formControl('input',{value:remote.value,onInput:e=>{remote.value=e.target.value;approved.value=false}})]),
            h('label',[formControl('input',{type:'checkbox',checked:approved.value,onChange:e=>approved.value=e.target.checked}),' I approve sending this branch and its history to '+remote.value]),
            button('Push reviewed commit',()=>act(()=>git('push')),working.value||!approved.value||!remote.value)
          ]):null
        ]):null
      ]:tab==='task'?[
        h('h2','Task & examples'),
        h('p','The model receives these examples in every session. Run checks compares your function against the same pairs.'),
        functionFields(draft.value,d.runtime.target,context.value.extras,false),
        h('p','Change the current session’s workflow in Workspace. Saved recordings keep their original examples.')
      ]:tab==='instructions'?[
        h('h2','Project instructions'),
        preview.value?.guidance?h('label',[formControl('input',{type:'checkbox',checked:o.teach,onChange:e=>{o.teach=e.target.checked;preview.value.preview=''}}),' Include template guidance']):null,
        preview.value?.guidance?h('pre',preview.value.guidance):null,
        h('label',['Additional instructions',formControl('textarea',{rows:5,value:o.instructions,onInput:e=>{o.instructions=e.target.value;if(preview.value)preview.value.preview=''}})]),
        button('Preview instructions',()=>act(inspect),working.value,'usa-button--outline'),
        o.browser?h('section',[
          h('h3','Project skill'),
          h('p','Review one optional guide for this project. Its description and requested text can reach the selected model. Scripts stay inert. Choose Use this skill, then Save settings.'),
          ...['SKILL.md or ZIP','skill folder'].map((label,i)=>h('label',['Import '+label,formControl('input',{type:'file',...(i?{webkitdirectory:'',multiple:true}:{accept:'.md,.zip'}),onChange:ev=>act(()=>loadSkill(ev))})])),
          skill.value?h('div',[
            h('p',origin.value+' · '+skill.value.name+' v'+skill.value.version+' · '+Object.keys(skill.value.files).length+' files'),
            h('label',['Skill source',formControl('textarea',{rows:6,value:skillText.value,onInput:ev=>skillText.value=ev.target.value})]),
            button('Preview skill',()=>act(()=>showSkill({files:skill.value.files,source:skillText.value},origin.value)),working.value,'usa-button--outline'),
            skillText.value===skill.value.source?h('div',[
              h('p','Full guide · approximately '+Math.ceil(skill.value.body.length/4)+' tokens'),
              h('pre',skill.value.body),h('p',skill.value.lite?'Lite guide':'Lite unavailable. The full guide will be used.'),
              skill.value.lite?h('pre',skill.value.lite):null,
              button('Use this skill',()=>{o.browser.skill=skill.value.files;message.value='Save settings to activate this guide.'}),
              button('Export skill ZIP',()=>act(exportSkill),working.value,'usa-button--outline')
            ]):null
          ]):null,
          skill.value||o.browser.skill?button('Reset project skill',()=>{skill.value=null;delete o.browser.skill;message.value='Save settings to remove the project skill.'},false,'usa-button--unstyled'):null
        ]):null
      ]:tab==='models'?[
        h('h2','Preferred model'),
        h('label',[formControl('input',{type:'checkbox',checked:usePreferred.value,onChange:e=>{usePreferred.value=e.target.checked;if(!usePreferred.value)o.preferred=null}}),' Offer a preferred provider and model for new sessions']),
        usePreferred.value?h(ProviderPicker,{mode:'project',editingMode:o.editingMode,state:context.value,value:o.preferred,onChoice:v=>o.preferred=v}):null,
        h('p','Session choices take precedence. You confirm a change of provider in the workspace.')
      ]:[
        h('h2','Agent execution'),
        h('label',['Project preset',formControl('select',{value:o.presetId,onChange:e=>o.presetId=e.target.value},[
          h('option',{value:''},'Follow model settings'),...(context.value.profiles?.items||[]).filter(p=>p.scope==='harness').map(p=>h('option',{value:p.id},p.name+' v'+p.version))
        ])]),
        o.browser?h('div',[
          choice('Model consultations',o.browser.consult||'off',[['off','Off'],['ask','Ask before each request'],['allowed','Allowed']],v=>o.browser.consult=v),
          o.browser.consult&&o.browser.consult!=='off'?h('div',[
            h('label',[formControl('input',{type:'checkbox',checked:o.browser.localOnly!==false,onChange:e=>o.browser.localOnly=e.target.checked}),' Local model only for consultations']),
            h('p','The same model can receive your goal, public check results and selected source files in up to three separate requests. These share the task budget. Compact tools disable consultation.')
          ]):null,
          choice('Guided workflow method',o.browser.method||'',[['','Standard guided'],...(window.SpudHarness?.methods?.choices||[])],v=>o.browser.method=v),
          h('p','Applies to Guided sessions. The workflow records checks and skipped steps in your session.'),
          h('h3','Browser task limits'),
          ...[['turns','Model turns',24,1,100],['minutes','Minutes','12 min 46 s',1,120],['cost','OpenRouter spend threshold (USD)','Off',0.001,100],['context','Context target (KiB of text)',d.runtime.task==='modular'?48:'Off',8,256]].map(([key,label,placeholder,min,max])=>
            h('label',[label,formControl('input',{type:'number',min,max,step:key==='cost'?'any':1,placeholder:String(placeholder),value:o.browser[key]??'',onInput:e=>o.browser[key]=e.target.value===''?'':e.target.valueAsNumber})])),
          h('p','Blank fields use defaults. A request may cross the spend threshold. When enabled, missing cost data stops further OpenRouter requests. Local models ignore this setting.'),
          h('label',[formControl('input',{type:'checkbox',checked:!!o.browser.compact,onChange:e=>o.browser.compact=e.target.checked}),' Compact tools · limit model tools to list, read, write, patch, test and skill lookup. This also hides script tools.']),
          h('label',[formControl('input',{type:'checkbox',checked:!!o.browser.stateful,onChange:e=>o.browser.stateful=e.target.checked}),' Keep named JavaScript scratch data between probes in tools and scripts mode']),
          h('p',{class:'usa-hint'},'Edits, fresh attempts and closing the session discard scratch data. Verification always starts clean.'),
          d.runtime.target==='site'?h('label',['Interaction check (optional JSON)',formControl('textarea',{rows:3,placeholder:'["add","!result=1"]',value:o.browser.checks||'',onInput:e=>o.browser.checks=e.target.value}),
            h('span',{class:'usa-hint'},'Use up to 24 actions. Use id=value to fill, id to click, and !id=expected to compare text or a value. Checks run on a fresh page.')]):null
        ]):null,
        d.runtime?.task==='modular'?h('p','Modular websites use model tools for file changes.'):['site','web','page'].includes(d.runtime?.target)?h('div',[
          h('label',['Editing mode ',formControl('select',{'aria-label':'Editing mode',value:o.editingMode,onChange:e=>o.editingMode=e.target.value},[
            h('option',{value:''},'Follow preset'),h('option',{value:'tools'},'Model tools'),
            h('option',{value:'whole-files'},'Whole files · no model tools')
          ])]),
          h('p','SpudCode sends the current files with each request, saves complete replacements and runs checks automatically. Investigate stays read-only and uses tools.')
        ]):null,
        h('p',[d.template||d.stack,' ',h('strong',{class:'execution'},Artifact.environment(d.mode,d.template==='session'))]),
        d.runtime?h('p','This project keeps its runtime when reopened. Use Files to edit, preview and export the application.'):
        d.template==='session'?h('p','Conversation only. Open a saved candidate to continue its files in a new project.'):
        context.value.serverMode==='sandbox'?h('label',['Execution environment ',formControl('select',{value:o.editOnly?'workspace':'sandbox',onChange:e=>o.editOnly=e.target.value==='workspace'},[
          h('option',{value:'sandbox'},'Docker · Linux'),h('option',{value:'workspace'},'Edit only')
        ])]):h('p','This archived project has no runner. Use Files to review its source.')
      ],
      tab==='git'?null:tab!=='execution'||o.browser||['site','web','page'].includes(d.runtime?.target)||context.value.serverMode==='sandbox'&&!d.runtime&&d.template!=='session'?button(tab==='task'?'Save task & examples':'Save settings',()=>act(save),working.value):null,
      message.value?h('p',{role:'status'},message.value):null,
      tab==='instructions'&&preview.value?.preview?h('section',[h('h3','Instruction preview'),
        !preview.value.live?h('p','Preview for edit-only tools. Open this workspace to include its active command tools.'):null,
        h('pre',preview.value.preview)]):null
    ]);
  }
  return ()=>{
    const d=data.value;
    if(d?.archived)return panel(name,[
      link('projects','All projects'),h('h2','Archived project'),
      h('p','Read-only source. The original files and history stay here.'),feedback(error.value),
      d.convertible?h('div',{class:'recordRow'},[
        h('label',['New browser project name',formControl('input',{value:destinationName.value,onInput:e=>destinationName.value=e.target.value})]),
        button('Create browser copy',()=>act(async()=>{
          const copy=await api('convert-project',{name,token:d.token,destination:destinationName.value.trim()});
          go('projects/'+encodeURIComponent(copy.name));
        }),working.value||!destinationName.value.trim())
      ]):h('p','This runtime has no automatic conversion. Copy the relevant source into a browser project.'),
      ...Object.entries(d.files).map(([file,text])=>h('section',[h('h3',file),h('pre',text)])),
      ...d.threads.map(t=>link('viewer/session/'+encodeURIComponent(name)+'/'+t.id,'Read session '+t.id))
    ]);
    return panel(name,[
      toolPanel('',[
        link('projects','All projects'),
        ...demoSite?[]:Object.entries({overview:'Overview',...(draft.value?{task:'Task & examples'}:{}),instructions:'Instructions',models:'Models',execution:'Execution',...(d?.runtime?{git:'Git'}:{})}).map(([id,title])=>
          h('a',{href:routes.format(path,{tab:id==='overview'?null:id}),'aria-current':tab===id?'page':undefined},title)),
        d?button('Open workspace',open,working.value):null,
        d&&Object.keys(d.files).length?link(routes.filePath(name),'Browse files'):null
      ]),
      feedback(error.value),
      !d?null:tab!=='overview'?settings(d):h('section',[
        h('p',[(d.template||d.stack||'Project'),demoSite?null:[' ',h('strong',{class:'execution'},Artifact.environment(d.mode,d.template==='session'))]]),
        d.options?.benchVersion?h('p','Created from bench '+d.options.benchVersion.id+' · version '+d.options.benchVersion.revision):null,
        draft.value?h('p',[d.runtime.spec.prompt,' · ',link(path+'?tab=task',d.runtime.spec.examples.length+' saved examples')]):null,
        d.lastModel?h('p',['Last model used · ',h('strong',d.lastModel.id),' · '+new Date(d.lastModel.at).toLocaleString()]):null,
        d.options?.preferred?h('p','Preferred model · '+d.options.preferred.id):null,
        d.candidates?.length?h('section',[
          h('h2','Saved candidates'),
          h('p','Open a recording to continue a separate working copy. The original grade stays with the candidate.'),
          ...d.candidates.map(c=>{
            const base='viewer/candidate/'+encodeURIComponent(name)+'/'+c.id;
            return h('div',{class:'recordRow'},[
              h('div',[link(base,c.title),h('small',[new Date(c.at).toLocaleString(),c.title.includes(c.model)?null:c.model,c.execution,c.shell,Number.isFinite(c.cost)&&('$'+c.cost.toFixed(4))].filter(Boolean).join(' · '))]),
              c.source&&/^[a-zA-Z0-9_.-]+$/.test(c.source)?link('viewer/'+(c.compact?'replay':'bench')+'/'+encodeURIComponent(c.source),'Source benchmark'):null,
              c.artifact?[link(base+'?view=artifact','Open artifact'),link(base+'?continue=1','Continue as project')]:null
            ]);
          })
        ]):null,
        h('h2','Conversations'),
        ...d.threads.map(t=>h('div',{class:'recordRow'},[
          link((t.count?'viewer/session/':'workspace/')+routes.identity({name,active:t.id}),t.title),
          (t.count?t.count+' events':'Start a task')+(t.archived?' · Archived':'')
        ]))
      ])
    ]);
  };
}};
pages.projects={setup(){
  if(destination.value.project)return ()=>h(ProjectSummary);
  if(!demoSite&&destination.value.params.create==='1')return ()=>h(NewProject);
  const list=ref([]),templates=ref([]),name=ref(''),id=ref('browser'),error=ref(''),pending=ref(false),state=ref({});
  const creating=ref(false),ready=ref(false);
  async function load(){
    error.value='';
    try{
      state.value=await api('state');
      templates.value=demoSite?[...(await api('templates')).items,{id:'session',title:'Session Project',guide:'A conversation with no file tools or automated checks.'}]:(await api('project-types')).items;
      list.value=(await api('projects')).items;
      ready.value=true;
    }catch(e){error.value=e.message}
  }
  onMounted(load);
  const timer=setInterval(async()=>{
    if(state.value.busy)try{state.value=await api('state')}catch(e){error.value=e.message}
  },1000);
  onUnmounted(()=>clearInterval(timer));
  async function activate(title,open=false,temporary=false){
    pending.value=true;
    try{
      if(temporary){
        if(state.value.name)await api('temporary',{name:state.value.name});
      }else await api('switch',{name:title,open,id:id.value});
      go('workspace');
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  return ()=>{
    const s=state.value,temp=!demoSite&&!s.name&&s.hasWork;
    return panel('Projects',[
      ready.value?toolPanel('',[
        h('strong','Saved projects · '+list.value.length),
        button('New project',()=>{if(!demoSite)return go('projects',{create:1});error.value='';creating.value=true},pending.value||s.busy),
        !demoSite?button(temp?'Resume temporary workspace':'Start temporary workspace',()=>activate(null,false,true),pending.value||s.busy,'usa-button--unstyled'):null
      ]):null,
      !creating.value?feedback(error.value):null,
      error.value&&!ready.value?button('Retry',load):null,
      temp?h('section',{class:'temporary'},[
        h('p','Save temporary work before switching projects.'),
        h('div',{class:'sessionTools'},[h(SaveWork,{state:s,disabled:s.busy}),h(SessionActions,{state:s}),s.files.length?link('files','Browse files'):null]),
        s.busy?link('workspace','Return to session'):null
      ]):null,
      ready.value&&!list.value.length?h('p','No saved projects yet.'):null,
      ...list.value.map(p=>h('div',{class:'recordRow'},[
        h('div',[h('strong',p.invalid?p.name:link('projects/'+encodeURIComponent(p.name),p.name)),
          h('small',p.invalid?'Unreadable project':[templates.value.find(t=>t.id===p.template)?.title||p.template||p.stack||'Project',
            p.environment?[' ',h('strong',{class:'execution'},({browser:'In browser',docker:'Docker',edit:'Edit only',conversation:'Conversation only'})[p.environment]||p.environment)]:null,
            ' · '+new Date(p.updated).toLocaleString()])]),
        p.archived?link('projects/'+encodeURIComponent(p.name),'Review archive'):button('Open workspace',()=>activate(p.name,true),pending.value||p.invalid||s.busy,'usa-button--outline')
      ])),
      creating.value?modal('New project',()=>creating.value=false,[
        h('label',{for:'new-name'},'Project name'),
        formControl('input',{id:'new-name',autofocus:true,value:name.value,placeholder:'Weekly reports',onInput:e=>name.value=e.target.value}),
        h('label',{for:'new-type'},'Project type'),
        formControl('select',{id:'new-type',value:id.value,onChange:e=>id.value=e.target.value},templates.value.map(t=>h('option',{value:t.id},t.title))),
        h('p',templates.value.find(t=>t.id===id.value)?.guide),feedback(error.value),
        button('Create project',()=>activate(name.value),pending.value||!name.value.trim())
      ]):null
    ]);
  };
}};
const ModelSearch={setup(){
  const {model,provider,endpoint}=context.value,cloud=provider==='openrouter';
  const job=ref({}),probe=ref(null),error=ref(''),pending=ref(false),notice=ref('');
  const minutes=ref(''),usd=ref(cloud?'':'0'),goal=ref('quality'),count=ref(5);
  let timer,closed=false;
  const request=(action,data={})=>api('auto-tune',{model,provider,endpoint,action,...data});
  async function update(action='status',data={}){
    clearTimeout(timer);
    pending.value=true;error.value='';
    try{
      const result=await request(action,data);
      if(action==='probe')probe.value=result;
      else {
        job.value=result;
        if(result.state==='paused'){goal.value=result.goal;count.value=result.count}
        if(result.applied){notice.value='Saved and preferred for this model.';await refreshContext()}
      }
    }catch(e){error.value=e.message}
    finally{
      pending.value=false;
      if(!closed&&job.value.state==='running')timer=setTimeout(()=>update(),2500);
    }
  }
  async function quick(){
    const p=probe.value;
    pending.value=true;
    try{
      let id=p.profile;
      if(!id){
        const profile={...context.value.profiles.startup,scope:'harness',name:'Quick '+model.slice(-22)+' '+Date.now(),
          editingMode:p.editingMode,teach:false,sampling:{}};
        id=(await api('tuning',{action:'save',profile,model,scope:'harness'})).active;
      }
      await api('tuning',{action:'exact',id,model,scope:'harness'});
      notice.value='Preference saved.';probe.value=null;
      await refreshContext();
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  async function start(resume){
    const budget={minutes:Number(minutes.value),usd:Number(usd.value),count:count.value,goal:goal.value,resume};
    const ok=await SpudUI.decide({title:resume?'Resume model tuning?':'Start model tuning?',
      message:'Authorize '+provider+' · '+model+' for up to '+budget.minutes+' more minutes and $'+budget.usd+' more in API charges. '+
        (cloud?'Tasks and generated code go to OpenRouter. Charges for interrupted calls may be delayed. ':'Use only an unmetered local endpoint. ')+
        (job.value.state==='paused'&&!resume?'This replaces your paused search.':'The search continues if you close the tab.'),
      action:'Approve and run',destructive:false});
    if(ok){minutes.value='';usd.value=cloud?'':'0';await update('start',{...budget,approved:true})}
  }
  onMounted(()=>update());
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  return ()=>{
    const j=job.value,running=j.state==='running',locked=pending.value||running||context.value.busy;
    const ready=Number.isInteger(+minutes.value)&&+minutes.value>=1&&+minutes.value<=1440&&(!cloud||+usd.value>0&&+usd.value<=100);
    return h('section',{class:'tuneBox'},[
      h('h2','Tune this model'),
      h('p',model+' · '+provider),
      h('p','Quick setup reads model availability, advertised capabilities and saved preferences. It generates no tokens.'),
      button('Check compatibility',()=>update('probe'),locked,'usa-button--outline'),
      probe.value?h('p',[probe.value.reason+' ',button('Use '+(probe.value.editingMode==='tools'?'model tools':'whole files'),quick,locked)]):null,
      h('h3','Benchmark settings'),
      h('p','SpudCode tries settings on Kiosk and Password, then checks the best challenger against the baseline on Reader and Second Date. Each attempt gets up to three minutes. Docker runs in fresh projects.'),
      j.state?h('div',[
        h('p',{role:'status'},j.state+' · '+j.rows.length+' of '+(j.count*2+4)+' attempts · $'+(j.spent+(j.reserved||0)).toFixed(5)+' spent or reserved for unconfirmed calls'+(running?' · ends by '+new Date(j.until).toLocaleTimeString()+' · $'+j.limit.toFixed(4)+' total limit':'')),
        j.message?feedback(j.message,j.state==='paused'?'warning':'info'):null,
        j.rows.some(r=>!r.valid)?h('p','Excluded '+j.rows.filter(r=>!r.valid).length+' failed or empty attempts.'):null,
        ...j.validation.map(r=>h('p',(r.i?'Candidate '+(r.i+1):'Baseline')+' · '+r.points+'/18 · '+r.cell.editingMode+' · '+r.cell.shell+' · temperature '+(r.cell.temperature??'default')+' · top p '+(r.cell.top_p??'default')+(r.cell.editingMode==='tools'?' · checks every '+r.cell.every+' edits · hints '+(r.cell.hints?'on':'off')+' · adaptive batching '+(r.cell.adaptive?'on':'off'):''))),
        j.winner!=null&&!j.applied?button('Save and prefer winning preset',()=>update('apply',{id:j.id}),locked):null,
        link('bench','View benchmark recordings')
      ]):null,
      running?button('Pause tuning',()=>update('pause',{id:j.id}),pending.value):h('div',[
        h('div',{class:'tuneGrid'},[
          choice('Search size',String(count.value),[['5','14 attempts'],['10','24 attempts'],['20','44 attempts']],v=>count.value=+v),
          choice('Objective',goal.value,[['quality','Most checks passed'],['balanced','Balanced'],['fast','Fast']],v=>goal.value=v),
          h('label',['Maximum minutes',formControl('input',{type:'number',min:1,max:1440,value:minutes.value,onInput:e=>minutes.value=e.target.value})]),
          h('label',['Maximum API cost in USD',formControl('input',{type:'number',min:0,max:100,step:'any',disabled:!cloud,value:usd.value,onInput:e=>usd.value=e.target.value})])
        ]),
        h('p','Balanced subtracts one point for every three minutes spent. Fast subtracts three. Pausing stops the current attempt and keeps completed results.'),
        h('p',cloud?'Before each request we reserve a full context and up to 4,096 output tokens. Unknown prices stop tuning.':'Local tuning assumes a free local endpoint. Do not connect a paid proxy.'),
        j.state==='paused'?button('Resume with new budget',()=>start(j.id),locked||!ready||j.goal!==goal.value||j.count!==count.value):null,
        button('Review new search',()=>start(),locked||!ready)
      ]),
      feedback(error.value),h('p',{role:'status'},notice.value)
    ]);
  };
}};
const ProfilePicker={props:['scope'],setup(props){
  const sampling=props.scope==='sampling';
  const active=d=>sampling?d.sample:d.active;
  const preferredId=d=>sampling?d.samplingPreference:d.harnessPreference;
  const draft=ref(null),pending=ref(false),message=ref(''),error=ref(''),revision=ref('');
  const options=[['bash','Bash'],['powershell','PowerShell'],['python_c','Python -c'],['node_e','Node -e']];
  const shellLabel=s=>s==='tools'?'Structured tools only':s==='auto'?'Automatic commands':s==='all'?'All four interpreters':
    s.split(',').map(key=>options.find(o=>o[0]===key)?.[1]).join(' + ');
  const data=()=>context.value.profiles;
  async function change(action,id,profile,version){
    pending.value=true;error.value='';message.value='';
    try{
      const result=await api('tuning',{action,id,profile,version,scope:props.scope,model:context.value.model});
      draft.value=null;
      await refreshContext();
      message.value=action==='prefer'?(id?'Preference saved.':'Preference cleared.'):action==='delete'?'Profile deleted.':
        'Active for future turns · '+(result.items.find(i=>i.id===active(result))?.name||'Startup defaults');
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  function edit(item){
    draft.value=JSON.parse(JSON.stringify({...data().startup,...item,
      ...(item?{}:sampling?{sampling:data().effective.sampling}:{...data().effective,sampling:{}}),
      scope:props.scope,name:item?.name||'',teach:false}));
    message.value=error.value='';
  }
  function editor(p){
    const numeric=(label,key,min,max,step,source=p.sampling)=>h('label',[label,formControl('input',{type:'number',min,max,step,placeholder:'Server default',value:source[key]??'',
      onInput:e=>{if(e.target.value==='')delete source[key];else source[key]=Number(e.target.value)}})]);
    const toggle=(text,key)=>h('label',[formControl('input',{type:'checkbox',checked:p[key],onChange:e=>p[key]=e.target.checked}),' '+text]);
    const chosen=p.shell==='all'?options.map(o=>o[0]):['auto','tools'].includes(p.shell)?[]:p.shell.split(',');
    return h('form',{class:'tuneEditor',onSubmit:e=>{e.preventDefault();change('save',p.id,p)}},[
      h('h3',p.id?'Edit profile':'New profile'),
      h('label',['Profile name',formControl('input',{required:true,maxlength:50,value:p.name,onInput:e=>p.name=e.target.value})]),
      ...sampling?[
      h('p','Leave a field empty for the provider default. Local servers may ignore unsupported options. OpenRouter receives temperature, top p and the response limit.'),
      h('div',{class:'tuneGrid'},[numeric('Maximum response tokens','max_tokens',1,131072,1),numeric('Temperature','temperature',0,2,0.01),numeric('Top p','top_p',0.001,1,0.001),
        numeric('Top k · local','top_k',0,1000,1),numeric('Min p · local','min_p',0,1,0.001),numeric('Seed · local','seed',0,2147483647,1)]),
      ]:[
      h('label',['Editing mode',formControl('select',{value:p.editingMode||'tools',onChange:e=>p.editingMode=e.target.value},[
        h('option',{value:'tools'},'Model tools'),h('option',{value:'whole-files'},'Whole files where supported')])]),
      h('p','Command settings apply when using tools. Whole files are available in browser projects and supported benchmarks.'),
      h('label',['OpenRouter reasoning effort',formControl('select',{value:p.effort||'default',onChange:e=>p.effort=e.target.value},
        ['default','none','low','high'].map(value=>h('option',{value},value)))]),
      toggle('Include sampling settings in this preset','includeSampling'),
      p.includeSampling?h('div',{class:'tuneGrid'},[numeric('Maximum response tokens','max_tokens',1,131072,1),numeric('Preset temperature','temperature',0,2,0.01),numeric('Preset top p','top_p',0.001,1,0.001)]):null,
      h('label',[formControl('input',{type:'checkbox',checked:p.shell==='auto',onChange:e=>p.shell=e.target.checked?'auto':'tools'}),' Automatic · Bash, or PowerShell for PowerShell projects']),
      h('div',{class:'tuneGrid'},options.map(([id,label])=>h('label',[formControl('input',{type:'checkbox',checked:chosen.includes(id),onChange:e=>{
        const next=options.map(o=>o[0]).filter(k=>k===id?e.target.checked:chosen.includes(k));
        p.shell=next.length===4?'all':next.join(',')||'tools';
      }}),' '+label]))),
      h('p',[h('strong',shellLabel(p.shell)),'. Each Docker call starts at /tmp/project. Directory changes and shell writes vanish when the call ends. Test gates still execute project code in Docker.']),
      h('div',{class:'tuneGrid'},[toggle('Repair malformed tool arguments','repair'),toggle('Runtime error hints','hints'),toggle('Adaptive tool batching','adaptive')]),
      numeric('Check every N edits · 0 disables periodic checks','every',0,48,1,p)],
      h('div',{class:'presets'},[h('button',{type:'submit',class:'usa-button',disabled:pending.value},'Save and use profile'),
        button('Cancel',()=>draft.value=null,pending.value,'usa-button--outline')])
    ]);
  }
  return ()=>{
    const d=data();
    if(!d)return null;
    const items=d.items.filter(p=>p.scope===props.scope);
    const item=items.find(p=>p.id===active(d)),e=d.effective;
    const legacy=d.items.find(p=>!p.scope&&p.id===d.active);
    const locked=pending.value||context.value.busy||!!d.error;
    const params=Object.entries(e.sampling||{}).map(([k,v])=>k==='reasoning'?'Reasoning effort '+v.effort:k+' '+v).join(' · ');
    const preferred=items.find(p=>p.id===preferredId(d));
    const earlier=(d.history||[]).filter(p=>p.id===item?.id);
    return h('section',{class:'tuneBox'},[
      h('h2',sampling?'Sampling profiles':'Harness profiles'),
      h('p',[h('strong',context.value.model),' · '+(d.group||'Unknown family or size · manual selection')]),
      h('p','Profiles are saved on this machine. Switching applies to future turns in all tabs on this server.'),
      draft.value?editor(draft.value):h('div',[
        h('label',['Active profile',formControl('select',{disabled:locked,value:item?.id||'',onChange:ev=>change('use',ev.target.value)},[
          h('option',{value:''},legacy&&!item?legacy.name+' · legacy combined':'Startup defaults'),...items.map(p=>h('option',{value:p.id},p.name))])]),
        !sampling&&d.modified?h('p','Temporary overrides are active. Edit this profile to save them.'):null,
        h('p',sampling?params||'Provider sampling defaults':[shellLabel(e.shell),e.repair?'Repair arguments':'Strict arguments',e.hints?'Hints on':'Hints off',e.adaptive?'Adaptive batches':'Full batches',e.every?'Check every '+e.every+' edits':'Periodic checks off'].join(' · ')),
        ...d.items.filter(p=>!p.scope).map(p=>h('p',[p.name+' · Legacy combined profile ',button('Copy '+(sampling?'sampling':'harness')+' settings',()=>edit({...p,id:undefined,name:p.name+(sampling?' sampling':' harness'),sampling:sampling?p.sampling:{}}),locked,'usa-button--unstyled')])),
        h('div',{class:'presets'},[button('New profile',()=>edit(),locked),item?.origin==='bundled'?button('Customize a copy',()=>edit({...item,id:undefined,name:item.name+' copy'}),locked):item?button('Edit profile',()=>edit({...item,...e,id:item.id,version:item.version,name:item.name,...(!sampling?{sampling:item.sampling,editingMode:item.editingMode}:{})}),locked,'usa-button--outline'):null,
          item&&item.origin!=='bundled'?button('Delete profile',async()=>{
            if(await SpudUI.decide({title:'Delete profile?',message:'This removes '+item.name+' and its family preferences.',action:'Delete profile'}))change('delete',item.id)
          },locked,'usa-button--unstyled'):null]),
        item?h('p',[item.origin,'v'+item.version,!sampling?(item.editingMode==='whole-files'?'Whole files where supported':item.toolMenu==='compact'?'Compact tool menu':'Tools'):null,item.effort&&item.effort!=='default'?'Reasoning effort '+item.effort:null,item.reason||item.evidence?.summary].filter(Boolean).join(' · ')):null,
        !sampling?h('p',d.pinned?'Project settings override this selection.':d.recommendation?'Recommended for this model · '+d.items.find(p=>p.id===d.recommendation)?.name:'No model preset yet. Use defaults or tune this model.'):null,
        !sampling&&item&&item.id!==d.exact?button('Prefer for this model',()=>change('exact',item.id),locked,'usa-button--outline'):null,
        !sampling&&d.exact?button('Clear model preference',()=>change('exact',''),locked,'usa-button--unstyled'):null,
        earlier.length?h('div',{class:'presets'},[
          choice('Earlier version',revision.value,[['','Choose version'],...earlier.map(p=>[String(p.version),'v'+p.version])],v=>revision.value=v),
          button('Restore as new version',()=>change('restore',item.id,null,Number(revision.value)),locked||!earlier.some(p=>String(p.version)===revision.value),'usa-button--outline')
        ]):null,
        d.group?h('div',[h('p','When selecting '+d.group+' · '+(preferred?.name||'No preferred profile')),
          item&&item.id!==preferredId(d)?button('Prefer for this family and size',()=>change('prefer',item.id),locked,'usa-button--outline'):null,
          preferred?button('Clear preference',()=>change('prefer',''),locked,'usa-button--unstyled'):null]):null
      ]),
      h('p',{role:'status'},message.value),
      feedback(d.error||error.value)
    ]);
  };
}};
