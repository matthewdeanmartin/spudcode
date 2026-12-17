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
      h('dialog',{ref:dialog,'aria-label':'Save to project'},[
        h('h2','Save to project'),
        s.sessionLinks?h('p','Save this conversation and its files together. Saving a new project also preserves revision history.'):
          h('p',{class:'warning'},'This older server can only save files. Saving also downloads the available conversation as X-ray JSON. Keep the download before restarting.'),
        list.value.length&&s.sessionLinks?h('label',['Destination',h('select',{class:'usa-select',value:target.value,onChange:e=>target.value=e.target.value},[
          h('option',{value:''},'New project'),...list.value.map(p=>h('option',{value:p.name},p.name))
        ])]):null,
        target.value?h('p','Add a new session. Compatible files are added without replacing existing files. Conflicting names stop the save.'):null,
        h('label',[target.value?'Session title':'New project name',h('input',{class:'usa-input',value:title.value,onInput:e=>title.value=e.target.value})]),
        error.value?h('p',{class:'error',role:'alert'},error.value):null,
        h('div',{class:'presets'},[button(target.value?'Attach session':'Save project',save,working.value||!title.value.trim()),
          button('Cancel',()=>dialog.value.close(),working.value,'usa-button--outline')])
      ])
    ]);
  };
}};
const ProjectSummary={setup(){
  const name=destination.value.project,data=ref(null),error=ref('');
  onMounted(async()=>{try{data.value=await api('project',{name})}catch(e){error.value=e.message}});
  return ()=>panel(name,[
    link('projects','All projects'),
    error.value?h('p',{role:'alert'},error.value):null,
    data.value?h('section',[
      h('p',data.value.template||'Project'),
      button('Open workspace',async()=>{
        try{if((await api('state')).name!==name)await api('switch',{name,open:true});go('workspace')}catch(e){error.value=e.message}
      }),
      Object.keys(data.value.files).length?link(routes.filePath(name),'Browse files'):null,
      h('h2','Conversations'),
      ...data.value.threads.map(t=>h('p',[
        link('viewer/session/'+routes.identity({name,active:t.id}),t.title),
        ' · '+t.count+' events'+(t.archived?' · Archived':'')
      ]))
    ]):null
  ]);
}};
pages.projects={setup(){
  if(destination.value.project)return ()=>h(ProjectSummary);
  const list=ref([]),root=ref(''),templates=ref([]),name=ref(''),id=ref('browser'),error=ref(''),pending=ref(false),state=ref({});
  async function load(){
    error.value='';
    try{
      state.value=await api('state');
      templates.value=[...(await api('templates')).items,{id:'session',title:'Session Project',guide:'A standalone conversation. No project files, tools or automated checks. Expect less guidance for coding tasks.'}];
      const data=await api('projects');
      list.value=data.items;root.value=data.root;
    }catch(e){error.value=e.message}
  }
  onMounted(load);
  const timer=setInterval(async()=>{
    if(!state.value.busy)return;
    try{state.value=await api('state')}catch(e){error.value=e.message}
  },1000);
  onUnmounted(()=>clearInterval(timer));
  async function activate(title,open=false){
    pending.value=true;
    try{
      await api('switch',{name:title,open,id:id.value});
      go('workspace');
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  return ()=>panel('Projects',[
    h('p',root.value?'Named projects autosave here · '+root.value:'Choose a project type to start.'),
    error.value?h('p',{class:'error',role:'alert'},error.value):null,
    error.value&&!root.value?button('Retry',load):null,
    !demoSite&&!state.value.name&&(state.value.hasWork||state.value.files?.length||state.value.events?.length)?h('section',{class:'temporary'},[
      h('h2','Temporary session'),
      h('p','Save before switching projects. Exporting a session downloads a copy of the conversation.'),
      h('div',{class:'sessionTools'},[h(SaveWork,{state:state.value,disabled:state.value.busy}),h(SessionActions,{state:state.value}),state.value.files.length?link('files','Browse and export files'):null]),
      state.value.busy?h('p',['Work in progress. ',link('workspace','Return to session'),' to stop or wait for completion, then save.']):null
    ]):null,
    root.value?h('div',{class:'columns'},[
      h('section',[
        h('h2','New project'),
        h('label',{for:'new-name'},'Project name'),
        h('input',{id:'new-name',value:name.value,placeholder:'Weekly reports',onInput:e=>name.value=e.target.value}),
        h('label',{for:'new-type'},'Project type'),
        h('select',{id:'new-type',value:id.value,onChange:e=>id.value=e.target.value},templates.value.map(t=>h('option',{value:t.id},t.title))),
        h('p',templates.value.find(t=>t.id===id.value)?.guide),
        button('Create project',()=>activate(name.value),pending.value||!name.value.trim())
      ]),
      h('section',[h('h2','Saved projects'),!list.value.length?h('p','No saved projects yet.'):null,
        ...list.value.map(p=>h('div',{class:'credit'},[
          h('strong',p.invalid?p.name:link('projects/'+encodeURIComponent(p.name),p.name)),h('p',p.invalid?'Unreadable project':(p.template==='session'?'Session Project':p.template||p.stack)+' · '+new Date(p.updated).toLocaleString()),
          button('Open',()=>activate(p.name,true),pending.value||p.invalid,'usa-button--outline')
        ]))])
    ]):null
  ]);
}};
const ProfilePicker={setup(){
  const draft=ref(null),pending=ref(false),message=ref(''),error=ref('');
  const options=[['bash','Bash'],['powershell','PowerShell'],['python_c','Python -c'],['node_e','Node -e']];
  const shellLabel=s=>s==='tools'?'Structured tools only':s==='auto'?'Automatic commands':s==='all'?'All four interpreters':
    s.split(',').map(key=>options.find(o=>o[0]===key)?.[1]).join(' + ');
  const data=()=>context.value.profiles;
  async function change(action,id,profile){
    pending.value=true;error.value='';message.value='';
    try{
      const result=await api('tuning',{action,id,profile,model:context.value.model});
      draft.value=null;
      await refreshContext();
      message.value=action==='prefer'?(id?'Preference saved.':'Preference cleared.'):action==='delete'?'Profile deleted.':
        'Active for future turns · '+(result.items.find(i=>i.id===result.active)?.name||'Startup defaults');
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  function edit(item){
    draft.value=JSON.parse(JSON.stringify(item||{...data().effective,name:''}));
    message.value=error.value='';
  }
  function editor(p){
    const numeric=(label,key,min,max,step,source=p.sampling)=>h('label',[label,h('input',{class:'usa-input',type:'number',min,max,step,placeholder:'Server default',value:source[key]??'',
      onInput:e=>{if(e.target.value==='')delete source[key];else source[key]=Number(e.target.value)}})]);
    const toggle=(text,key)=>h('label',[h('input',{type:'checkbox',checked:p[key],onChange:e=>p[key]=e.target.checked}),' '+text]);
    const chosen=p.shell==='all'?options.map(o=>o[0]):['auto','tools'].includes(p.shell)?[]:p.shell.split(',');
    return h('form',{class:'tuneEditor',onSubmit:e=>{e.preventDefault();change('save',p.id,p)}},[
      h('h3',p.id?'Edit profile':'New profile'),
      h('label',['Profile name',h('input',{class:'usa-input',required:true,maxlength:50,value:p.name,onInput:e=>p.name=e.target.value})]),
      h('h3','Model sampling'),
      h('p','Leave a field empty for the provider default. Local servers may ignore unsupported options. OpenRouter receives only temperature and top p.'),
      h('div',{class:'tuneGrid'},[numeric('Temperature','temperature',0,2,0.01),numeric('Top p','top_p',0.001,1,0.001),
        numeric('Top k · local','top_k',0,1000,1),numeric('Min p · local','min_p',0,1,0.001),numeric('Seed · local','seed',0,2147483647,1)]),
      h('h3','Harness'),
      h('p','File tools and project checks stay available. Choose any combination of command tools or leave all unchecked for structured tools only.'),
      h('label',[h('input',{type:'checkbox',checked:p.shell==='auto',onChange:e=>p.shell=e.target.checked?'auto':'tools'}),' Automatic · Bash, or PowerShell for PowerShell projects']),
      h('div',{class:'tuneGrid'},options.map(([id,label])=>h('label',[h('input',{type:'checkbox',checked:chosen.includes(id),onChange:e=>{
        const next=options.map(o=>o[0]).filter(k=>k===id?e.target.checked:chosen.includes(k));
        p.shell=next.length===4?'all':next.join(',')||'tools';
      }}),' '+label]))),
      h('p',[h('strong',shellLabel(p.shell)),'. Each Docker call starts at /tmp/project. Directory changes and shell writes vanish when the call ends. Test gates still execute project code in Docker.']),
      h('div',{class:'tuneGrid'},[toggle('Repair malformed tool arguments','repair'),toggle('Runtime error hints','hints'),toggle('Adaptive tool batching','adaptive'),toggle('Include template guidance','teach')]),
      numeric('Check every N edits · 0 disables periodic checks','every',0,48,1,p),
      h('div',{class:'presets'},[h('button',{type:'submit',class:'usa-button',disabled:pending.value},'Save and use profile'),
        button('Cancel',()=>draft.value=null,pending.value,'usa-button--outline')])
    ]);
  }
  return ()=>{
    const d=data();
    if(!d)return null;
    const item=d.items.find(p=>p.id===d.active),e=d.effective;
    const locked=pending.value||context.value.busy||!!d.error;
    const params=Object.entries(e.sampling||{}).map(([k,v])=>k+' '+v).join(' · ');
    const preferred=d.items.find(p=>p.id===d.preferred);
    return h('section',{class:'tuneBox'},[
      h('h2','Tuning profiles'),
      h('p',[h('strong',context.value.model),' · '+(d.group||'Unknown family or size · manual selection')]),
      h('p','Profiles are saved on this machine. Switching applies to future turns in all tabs on this server.'),
      draft.value?editor(draft.value):h('div',[
        h('label',['Active profile',h('select',{class:'usa-select',disabled:locked,value:d.active||'',onChange:ev=>change('use',ev.target.value)},[
          h('option',{value:''},'Startup defaults'),...d.items.map(p=>h('option',{value:p.id},p.name))])]),
        d.modified?h('p','Temporary overrides are active. Edit this profile to save them.'):null,
        h('p',[h('strong',shellLabel(e.shell)),' · '+(params||'Provider sampling defaults')+' · '+(e.repair?'Repair arguments':'Strict arguments')+' · '+(e.hints?'Hints on':'Hints off')+' · '+(e.adaptive?'Adaptive batches':'Full batches')+' · '+(e.teach?'Guidance on':'Guidance off')+' · '+(e.every?'Check every '+e.every+' edits':'Periodic checks off')]),
        h('div',{class:'presets'},[button('New profile',()=>edit(),locked),item?button('Edit profile',()=>edit({...item,...e,name:item.name}),locked,'usa-button--outline'):null,
          item?button('Delete profile',()=>{if(confirm('Delete '+item.name+' and its family preferences?'))change('delete',item.id)},locked,'usa-button--unstyled'):null]),
        d.group?h('div',[h('p','When selecting '+d.group+' · '+(preferred?.name||'No preferred profile')),
          item&&item.id!==d.preferred?button('Prefer for this family and size',()=>change('prefer',item.id),locked,'usa-button--outline'):null,
          preferred?button('Clear preference',()=>change('prefer',''),locked,'usa-button--unstyled'):null]):null
      ]),
      h('p',{role:'status'},message.value),
      d.error||error.value?h('p',{role:'alert',class:'error'},d.error||error.value):null
    ]);
  };
}};

pages.models={setup(){
  const state=ref({}),ids=ref([]),error=ref('');
  const endpoint=ref(''),pending=ref(false);
  const granite=ref('');
  const cloudIds=ref([]),filter=ref(''),selection=ref(''),listing=ref(false),cloudError=ref('');
  async function catalog(){
    listing.value=true;cloudError.value='';
    try{
      cloudIds.value=(await api('router-models')).ids;
      const s=state.value;
      const preferred=[s.provider==='openrouter'?s.model:null,s.router.model,'mistralai/ministral-3b-2512'];
      selection.value=preferred.find(id=>cloudIds.value.includes(id))||'';
    }catch(e){cloudError.value=e.message}finally{listing.value=false}
  }
  async function activate(){
    listing.value=true;
    try{
      await api('provider',{provider:'openrouter',id:selection.value,graniteTps:granite.value?Number(granite.value):undefined});
      await refreshContext();state.value=context.value;document.querySelector('.tuneBox')?.scrollIntoView({block:'start'});
    }catch(e){cloudError.value=e.message}finally{listing.value=false}
  }
  function cloud(){
    const r=state.value.router;
    if(!r||demoSite)return null;
    const choices=cloudIds.value.filter(id=>id.toLowerCase().includes(filter.value.toLowerCase()));
    return h('section',{class:'credit'},[
      h('h2','OpenRouter'),
      h('p',r.disabled?'Disabled in CI.':r.ready?'Key detected · '+r.source:'Set OPENROUTER_API_KEY in .env or ../.env and restart SpudCode.'),
      h('p','Cloud use sends conversation history, project context and tool results to OpenRouter and its providers. Charges may apply. The selection affects all tabs in this process.'),
      r.ready?button('List OpenRouter models',catalog,listing.value,'usa-button--outline'):null,
      cloudIds.value.length?h('div',[
        h('label',['Filter cloud models',h('input',{type:'search',class:'usa-input',placeholder:'Granite, Ministral, Haiku…',value:filter.value,onInput:e=>{
          filter.value=e.target.value;selection.value=cloudIds.value.find(id=>id.toLowerCase().includes(filter.value.toLowerCase()))||'';
        }})]),
        h('label',['Tool-capable models · '+choices.length,h('select',{class:'usa-select',value:selection.value,onChange:e=>selection.value=e.target.value},[
          h('option',{value:''},'Choose a model'),...choices.map(id=>h('option',{value:id},id))
        ])]),
        h('label',['Granite effective output tokens/s for estimates',h('input',{class:'usa-input',type:'number',min:0.01,step:0.01,value:granite.value,placeholder:String(r.graniteTps.toFixed(2)),onInput:e=>granite.value=e.target.value})]),
        h('p','Leave blank to keep '+r.graniteTps.toFixed(2)+' tokens/s. Estimate assumes the same output volume and tool time.'),
        button('Use OpenRouter',activate,!selection.value||listing.value||state.value.busy)
      ]):null,
      cloudError.value?h('p',{class:'error'},cloudError.value):null
    ]);
  }
  async function connect(change=false){
    pending.value=true;error.value='';ids.value=[];
    try{
      if(!change){
        state.value=await api('state');
        endpoint.value=state.value.localEndpoint||state.value.endpoint||'';
        if(state.value.provider==='openrouter'){await catalog();return}
      }
      const result=change?await api('provider',{endpoint:endpoint.value.trim()}):await api('models');
      state.value=await api('state');
      ids.value=result.ids;await refreshContext();
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  onMounted(()=>connect());
  return ()=>panel('Model provider',[
    h('p',['Configured server · '+(state.value.endpoint||'No address')+' · ',link('workspace','Return to workspace')]),
    !demoSite?h(ProfilePicker,{key:context.value.model}):null,
    cloud(),h('h2','Local server'),
    h('p','SpudCode contacts a local OpenAI-compatible server for you. No browser CORS settings are required. Changing servers affects all tabs.'),
    h('label',['Endpoint',h('input',{class:'usa-input',placeholder:'http://127.0.0.1:18800/v1',value:endpoint.value,onInput:e=>endpoint.value=e.target.value})]),
    h('div',{class:'presets'},[button('Ollama preset',()=>endpoint.value='http://127.0.0.1:11434/v1',pending.value,'usa-button--outline'),
    button('llama.cpp preset',()=>endpoint.value='http://127.0.0.1:18800/v1',pending.value,'usa-button--outline'),
    button('Connect and list models',()=>connect(true),pending.value||!endpoint.value.trim())]),
    state.value.provider==='openrouter'&&!error.value?null:h('p',{role:'status'},pending.value?'Checking local server…':error.value||(ids.value.length?'Connected · '+ids.value.length+' available':'Connected. Load a model in your server, then retry.')),
    state.value.provider!=='openrouter'&&!ids.value.length&&!pending.value?button('Retry configured server',()=>connect(),false,'usa-button--outline'):null,
    ...ids.value.map(id=>h('div',{class:'credit'},[h('strong',id),h('br'),button('Select model',async()=>{
      try{await api('select',{id});await refreshContext();state.value=context.value;document.querySelector('.tuneBox')?.scrollIntoView({block:'start'})}catch(e){error.value=e.message}
    },!!state.value.busy)]))]);
}};
