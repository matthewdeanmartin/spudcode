'use strict';
pages.projects={setup(){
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
  async function activate(title,open=false,save=false){
    pending.value=true;
    try{
      await api(save?'name':'switch',{name:title,open,id:id.value});
      go('workspace');
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  return ()=>panel('Projects',[
    h('p',root.value?'Named projects autosave here · '+root.value:'Choose a project type to start.'),
    error.value?h('p',{class:'error',role:'alert'},error.value):null,
    error.value&&!root.value?button('Retry',load):null,
    root.value?h('div',{class:'columns'},[
      h('section',[
        h('h2','New project'),
        h('label',{for:'new-name'},'Project name'),
        h('input',{id:'new-name',value:name.value,placeholder:'Weekly reports',onInput:e=>name.value=e.target.value}),
        h('label',{for:'new-type'},'Project type'),
        h('select',{id:'new-type',value:id.value,onChange:e=>id.value=e.target.value},templates.value.map(t=>h('option',{value:t.id},t.title))),
        h('p',templates.value.find(t=>t.id===id.value)?.guide),
        button('Create project',()=>activate(name.value),pending.value||!name.value.trim()),
        !state.value.name&&state.value.files?.length?button('Save current files as project',()=>activate(name.value,false,true),pending.value||!name.value.trim(),'usa-button--outline'):null
      ]),
      h('section',[h('h2','Saved projects'),!list.value.length?h('p','No saved projects yet.'):null,
        ...list.value.map(p=>h('div',{class:'credit'},[
          h('strong',p.name),h('p',p.invalid?'Unreadable project':(p.template==='session'?'Session Project':p.template||p.stack)+' · '+new Date(p.updated).toLocaleString()),
          button('Open',()=>activate(p.name,true),pending.value||p.invalid,'usa-button--outline')
        ]))])
    ]):null
  ]);
}};
pages.models={setup(){
  const state=ref({}),ids=ref([]),error=ref('');
  const endpoint=ref(''),pending=ref(false);
  async function connect(change=false){
    pending.value=true;error.value='';ids.value=[];
    try{
      if(!change){
        state.value=await api('state');
        endpoint.value=state.value.endpoint||'';
      }
      const result=change?await api('provider',{endpoint:endpoint.value.trim()}):await api('models');
      state.value=await api('state');
      ids.value=result.ids;refreshContext();
    }catch(e){error.value=e.message}finally{pending.value=false}
  }
  onMounted(()=>connect());
  return ()=>panel('Local model provider',[
    h('p','Configured server · '+(state.value.endpoint||'No address')),
    h('p','SpudCode contacts a local OpenAI-compatible server for you. No browser CORS settings are required. Changing servers affects all tabs.'),
    h('label',['Endpoint',h('input',{class:'usa-input',placeholder:'http://127.0.0.1:18800/v1',value:endpoint.value,onInput:e=>endpoint.value=e.target.value})]),
    h('div',{class:'presets'},[button('Ollama preset',()=>endpoint.value='http://127.0.0.1:11434/v1',pending.value,'usa-button--outline'),
    button('llama.cpp preset',()=>endpoint.value='http://127.0.0.1:18800/v1',pending.value,'usa-button--outline'),
    button('Connect and list models',()=>connect(true),pending.value||!endpoint.value.trim())]),
    h('p',{role:'status'},pending.value?'Checking local server…':error.value||(ids.value.length?'Connected · '+ids.value.length+' available':'Connected. Load a model in your server, then retry.')),
    !ids.value.length&&!pending.value?button('Retry configured server',()=>connect(),false,'usa-button--outline'):null,
    ...ids.value.map(id=>h('div',{class:'credit'},[h('strong',id),h('br'),button('Select model',async()=>{
      try{await api('select',{id});refreshContext();go('workspace')}catch(e){error.value=e.message}
    },!!state.value.busy)]))]);
}};
