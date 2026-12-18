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
  const entry=destination.value,name=entry.project,data=ref(null),error=ref(''),message=ref(''),preview=ref(null),working=ref(false);
  const path='projects/'+encodeURIComponent(name);
  const tab=!demoSite&&['task','instructions','execution','models'].includes(entry.params.tab)?entry.params.tab:'overview';
  const draft=ref(null),options=ref({}),usePreferred=ref(false);
  const reload=async()=>{
    const item=await api('project',{name});
    data.value=item;
    if(item.runtime?.task==='custom')draft.value=functionDraft(item.runtime.spec,item.options?.workflow);
    options.value={teach:!!item.options?.teach,instructions:item.options?.instructions||'',preferred:item.options?.preferred||null,editOnly:!!item.options?.editOnly};
    usePreferred.value=!!options.value.preferred;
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
  function settings(d){
    const o=options.value;
    if(tab==='task'&&!draft.value)return h('p','This project has no custom function task.');

    return h('section',{class:'projectOptions'},[
      tab==='task'?[
        h('h2','Task & examples'),
        h('p','The model receives these examples in every session. Run checks compares your function against the same pairs.'),
        functionFields(draft.value,d.runtime.target),
        h('p','Change the current session’s workflow in Workspace. Saved recordings keep their original examples.')
      ]:tab==='instructions'?[
        h('h2','Project instructions'),
        preview.value?.guidance?h('label',[h('input',{type:'checkbox',checked:o.teach,onChange:e=>{o.teach=e.target.checked;preview.value.preview=''}}),' Include template guidance']):null,
        preview.value?.guidance?h('pre',preview.value.guidance):null,
        h('label',['Additional instructions',h('textarea',{class:'usa-textarea',rows:5,value:o.instructions,onInput:e=>{o.instructions=e.target.value;if(preview.value)preview.value.preview=''}})]),
        button('Preview instructions',()=>act(inspect),working.value,'usa-button--outline')
      ]:tab==='models'?[
        h('h2','Preferred model'),
        h('label',[h('input',{type:'checkbox',checked:usePreferred.value,onChange:e=>{usePreferred.value=e.target.checked;if(!usePreferred.value)o.preferred=null}}),' Offer a preferred provider and model for new sessions']),
        usePreferred.value?h(ProviderPicker,{mode:'project',state:context.value,value:o.preferred,onChoice:v=>o.preferred=v}):null,
        h('p','Session choices take precedence. You confirm a change of provider in the workspace.')
      ]:[
        h('h2','Agent execution'),
        h('p',[d.template||d.stack,' · ',Artifact.environment(d.mode,d.template==='session')]),
        d.runtime?h('p','This project keeps its runtime when reopened. Use Files to edit, preview and export the application.'):
        d.template==='session'?h('p','Conversation only. Open a saved candidate to continue its files in a new project.'):
        context.value.serverMode==='sandbox'?h('label',['Execution environment ',h('select',{value:o.editOnly?'workspace':'sandbox',onChange:e=>o.editOnly=e.target.value==='workspace'},[
          h('option',{value:'sandbox'},'Docker · Linux'),h('option',{value:'workspace'},'Edit only')
        ])]):h('p','This server allows editing only. Start a Docker workspace to use command tools.')
      ],
      tab!=='execution'||context.value.serverMode==='sandbox'&&!d.runtime&&d.template!=='session'?button(tab==='task'?'Save task & examples':'Save settings',()=>act(save),working.value):null,
      message.value?h('p',{role:'status'},message.value):null,
      tab==='instructions'&&preview.value?.preview?h('section',[h('h3','Instruction preview'),
        !preview.value.live?h('p','Preview for edit-only tools. Open this workspace to include its active command tools.'):null,
        h('pre',preview.value.preview)]):null
    ]);
  }
  return ()=>{
    const d=data.value;
    return panel(name,[
      h('div',{class:'toolPanel'},[
        link('projects','All projects'),
        ...demoSite?[]:Object.entries({overview:'Overview',...(draft.value?{task:'Task & examples'}:{}),instructions:'Instructions',models:'Models',execution:'Execution'}).map(([id,title])=>
          h('a',{href:routes.format(path,{tab:id==='overview'?null:id}),'aria-current':tab===id?'page':undefined},title)),
        d?button('Open workspace',open,working.value):null,
        d&&Object.keys(d.files).length?link(routes.filePath(name),'Browse files'):null
      ]),
      error.value?h('p',{role:'alert',class:'error'},error.value):null,
      !d?null:tab!=='overview'?settings(d):h('section',[
        h('p',[(d.template||d.stack||'Project'),demoSite?'':' · '+Artifact.environment(d.mode,d.template==='session')]),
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
  const alert=()=>error.value?h('p',{class:'error',role:'alert'},error.value):null;
  return ()=>{
    const s=state.value,temp=!demoSite&&!s.name&&s.hasWork;
    return panel('Projects',[
      ready.value?h('div',{class:'toolPanel'},[
        h('strong','Saved projects · '+list.value.length),
        button('New project',()=>{if(!demoSite)return go('projects',{create:1});error.value='';creating.value=true},pending.value||s.busy),
        !demoSite?button(temp?'Resume temporary workspace':'Start temporary workspace',()=>activate(null,false,true),pending.value||s.busy,'usa-button--unstyled'):null
      ]):null,
      !creating.value?alert():null,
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
            ({browser:'In browser',docker:'Docker',edit:'Edit only'})[p.environment],new Date(p.updated).toLocaleString()].filter(Boolean).join(' · '))]),
        button('Open workspace',()=>activate(p.name,true),pending.value||p.invalid||s.busy,'usa-button--outline')
      ])),
      creating.value?modal('New project',()=>creating.value=false,[
        h('label',{for:'new-name'},'Project name'),
        h('input',{id:'new-name',autofocus:true,value:name.value,placeholder:'Weekly reports',onInput:e=>name.value=e.target.value}),
        h('label',{for:'new-type'},'Project type'),
        h('select',{id:'new-type',value:id.value,onChange:e=>id.value=e.target.value},templates.value.map(t=>h('option',{value:t.id},t.title))),
        h('p',templates.value.find(t=>t.id===id.value)?.guide),alert(),
        button('Create project',()=>activate(name.value),pending.value||!name.value.trim())
      ]):null
    ]);
  };
}};
const ProfilePicker={props:['scope'],setup(props){
  const sampling=props.scope==='sampling';
  const active=d=>sampling?d.sample:d.active;
  const preferredId=d=>sampling?d.samplingPreference:d.harnessPreference;
  const draft=ref(null),pending=ref(false),message=ref(''),error=ref('');
  const options=[['bash','Bash'],['powershell','PowerShell'],['python_c','Python -c'],['node_e','Node -e']];
  const shellLabel=s=>s==='tools'?'Structured tools only':s==='auto'?'Automatic commands':s==='all'?'All four interpreters':
    s.split(',').map(key=>options.find(o=>o[0]===key)?.[1]).join(' + ');
  const data=()=>context.value.profiles;
  async function change(action,id,profile){
    pending.value=true;error.value='';message.value='';
    try{
      const result=await api('tuning',{action,id,profile,scope:props.scope,model:context.value.model});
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
    const numeric=(label,key,min,max,step,source=p.sampling)=>h('label',[label,h('input',{class:'usa-input',type:'number',min,max,step,placeholder:'Server default',value:source[key]??'',
      onInput:e=>{if(e.target.value==='')delete source[key];else source[key]=Number(e.target.value)}})]);
    const toggle=(text,key)=>h('label',[h('input',{type:'checkbox',checked:p[key],onChange:e=>p[key]=e.target.checked}),' '+text]);
    const chosen=p.shell==='all'?options.map(o=>o[0]):['auto','tools'].includes(p.shell)?[]:p.shell.split(',');
    return h('form',{class:'tuneEditor',onSubmit:e=>{e.preventDefault();change('save',p.id,p)}},[
      h('h3',p.id?'Edit profile':'New profile'),
      h('label',['Profile name',h('input',{class:'usa-input',required:true,maxlength:50,value:p.name,onInput:e=>p.name=e.target.value})]),
      ...sampling?[
      h('p','Leave a field empty for the provider default. Local servers may ignore unsupported options. OpenRouter receives only temperature and top p.'),
      h('div',{class:'tuneGrid'},[numeric('Temperature','temperature',0,2,0.01),numeric('Top p','top_p',0.001,1,0.001),
        numeric('Top k · local','top_k',0,1000,1),numeric('Min p · local','min_p',0,1,0.001),numeric('Seed · local','seed',0,2147483647,1)]),
      ]:[
      h('p','File tools and project checks stay available. Choose any combination of command tools or leave all unchecked for structured tools only.'),
      h('label',[h('input',{type:'checkbox',checked:p.shell==='auto',onChange:e=>p.shell=e.target.checked?'auto':'tools'}),' Automatic · Bash, or PowerShell for PowerShell projects']),
      h('div',{class:'tuneGrid'},options.map(([id,label])=>h('label',[h('input',{type:'checkbox',checked:chosen.includes(id),onChange:e=>{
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
    const params=Object.entries(e.sampling||{}).map(([k,v])=>k+' '+v).join(' · ');
    const preferred=items.find(p=>p.id===preferredId(d));
    return h('section',{class:'tuneBox'},[
      h('h2',sampling?'Sampling profiles':'Harness profiles'),
      h('p',[h('strong',context.value.model),' · '+(d.group||'Unknown family or size · manual selection')]),
      h('p','Profiles are saved on this machine. Switching applies to future turns in all tabs on this server.'),
      draft.value?editor(draft.value):h('div',[
        h('label',['Active profile',h('select',{class:'usa-select',disabled:locked,value:item?.id||'',onChange:ev=>change('use',ev.target.value)},[
          h('option',{value:''},legacy&&!item?legacy.name+' · legacy combined':'Startup defaults'),...items.map(p=>h('option',{value:p.id},p.name))])]),
        !sampling&&d.modified?h('p','Temporary overrides are active. Edit this profile to save them.'):null,
        h('p',sampling?params||'Provider sampling defaults':[shellLabel(e.shell),e.repair?'Repair arguments':'Strict arguments',e.hints?'Hints on':'Hints off',e.adaptive?'Adaptive batches':'Full batches',e.every?'Check every '+e.every+' edits':'Periodic checks off'].join(' · ')),
        ...d.items.filter(p=>!p.scope).map(p=>h('p',[p.name+' · Legacy combined profile ',button('Copy '+(sampling?'sampling':'harness')+' settings',()=>edit({...p,id:undefined,name:p.name+(sampling?' sampling':' harness'),sampling:sampling?p.sampling:{}}),locked,'usa-button--unstyled')])),
        h('div',{class:'presets'},[button('New profile',()=>edit(),locked),item?button('Edit profile',()=>edit({...item,...e,name:item.name}),locked,'usa-button--outline'):null,
          item?button('Delete profile',()=>{if(confirm('Delete '+item.name+' and its family preferences?'))change('delete',item.id)},locked,'usa-button--unstyled'):null]),
        d.group?h('div',[h('p','When selecting '+d.group+' · '+(preferred?.name||'No preferred profile')),
          item&&item.id!==preferredId(d)?button('Prefer for this family and size',()=>change('prefer',item.id),locked,'usa-button--outline'):null,
          preferred?button('Clear preference',()=>change('prefer',''),locked,'usa-button--unstyled'):null]):null
      ]),
      h('p',{role:'status'},message.value),
      d.error||error.value?h('p',{role:'alert',class:'error'},d.error||error.value):null
    ]);
  };
}};
