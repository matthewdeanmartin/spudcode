'use strict';
function colorLine(line){
  const parts=line.split(/("[^"]*"|'[^']*'|#.*|\/\/.*|\b(?:const|let|return|export|from|import|function|if|else|def|class|async|await|test|SELECT|WHERE|FROM|end)\b)/g);
  return parts.map((p,i)=>i%2?h('span',{class:/^['"]/.test(p)?'literal':/^[#/]/.test(p)?'comment':'keyword'},p):p);
}
async function exportTree(data){
  const root=await window.showDirectoryPicker({mode:'readwrite'});
  const folder=(data.name||'SpudCode').replace(/[^\p{L}\p{N}_-]+/gu,'-')+'-'+crypto.randomUUID().slice(0,8);
  const target=await root.getDirectoryHandle(folder,{create:true});
  for(const [file,content] of Object.entries(data.files)){
    const parts=file.split('/');
    if(parts.some(p=>!/^\w[\w.\-]*$/.test(p)))throw Error('Invalid filename');
    let dir=target;
    const leaf=parts.pop();
    for(const part of parts)dir=await dir.getDirectoryHandle(part,{create:true});
    const handle=await dir.getFileHandle(leaf,{create:true});
    const stream=await handle.createWritable();
    try{await stream.write(content);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
  }
  return root.name+'/'+folder;
}
pages.files={setup(){
  const data=ref({files:{}}),active=ref(''),tabs=ref([]),editing=ref(false),draft=ref(''),search=ref(''),message=ref(''),status=ref({});
  const project=destination.value.project;
  function openPath(path){
    if(path&&!Object.hasOwn(data.value.files,path)){
      active.value='';message.value='File unavailable in this project.';return;
    }
    if(message.value==='File unavailable in this project.')message.value='';
    select(path||Object.keys(data.value.files)[0]||'');
  }
  Vue.watch(destination,d=>{
    if(d.page==='files'&&d.project===project&&!editing.value)openPath(d.file);
  });
  function visit(name){
    if(data.value.name)go(routes.filePath(data.value.name,name));
    else select(name);
  }
  async function act(fn){
    message.value='';
    try{await fn()}catch(e){message.value=e.message}
  }
  function select(name){
    if(editing.value)return;
    active.value=name;
    if(name&&!tabs.value.includes(name))tabs.value.push(name);
    search.value='';
  }
  async function refresh(){
    status.value=await api('state');
    data.value=project?await api('project',{name:project}):await api('snapshot');
    if(!project&&data.value.name){location.replace('#/'+routes.filePath(data.value.name));return}
    tabs.value=tabs.value.filter(n=>Object.hasOwn(data.value.files,n));
    openPath(destination.value.file);
  }
  onMounted(()=>act(refresh));
  const timer=setInterval(()=>{
    if(status.value.busy)act(async()=>{
      status.value=await api('state');
      if(!status.value.busy&&!editing.value)await refresh();
    });
  },1200);
  onUnmounted(()=>clearInterval(timer));
  return ()=>{
    const files=data.value.files,names=Object.keys(files).sort();
    const groups=[...new Set(names.map(n=>n.includes('/')?n.split('/')[0]:''))];
    const src=files[active.value]||'',find=search.value.toLowerCase();
    const btn=n=>button(n.split('/').at(-1),()=>visit(n),editing.value,'usa-button--unstyled '+(n===active.value?'selected':''));
    return panel(data.value.name||'Project files',[
      project?link('projects/'+encodeURIComponent(project),'Project conversations'):null,
      h('p',data.value.readOnly?'Read-only snapshot. Open this project in the workspace to edit.':data.value.name?'Edits update your named project. Export creates an independent copy.':'Temporary work. Save the session with its files or download a copy before closing.'),
      !data.value.name&&status.value.library?h('div',{class:'sessionTools'},[
        h(SaveWork,{state:status.value,disabled:editing.value||status.value.busy}),h(SessionActions,{state:status.value})
      ]):null,
      !names.length?h('p',['No files available. ',link('projects','Open a project')]):null,
      names.length?h('div',{class:'explorer'},[
        h('div',{class:'tree'},groups.map(dir=>h('section',[
          h('strong',dir||'Project root'),...names.filter(n=>dir?n.startsWith(dir+'/'):!n.includes('/')).map(btn)
        ]))),
        h('div',{class:'source'},[
          h('div',{class:'tabs'},tabs.value.map(n=>button(n,()=>visit(n),editing.value,n===active.value?'':'usa-button--outline'))),
          !active.value?null:editing.value?h('div',[
            h('textarea',{rows:17,'aria-label':'Source',spellcheck:false,value:draft.value,onInput:e=>draft.value=e.target.value}),
            button('Save edit',()=>act(async()=>{
              const r=await api('edit',{name:data.value.name,version:data.value.version,path:active.value,content:draft.value});
              editing.value=false;await refresh();message.value=r.error||'Saved to project. Run checks again.';
            })),button('Cancel edit',()=>editing.value=false,false,'usa-button--outline')
          ]):h('div',[
            h('input',{type:'search',placeholder:'Find in file','aria-label':'Find in file',value:search.value,onInput:e=>search.value=e.target.value}),
            h('pre',{class:'code'},src.split('\n').map((line,i)=>!find||line.toLowerCase().includes(find)?
              h('div',[h('small',i+1),...colorLine(line)]):null)),
            data.value.readOnly?null:h('div',{class:'file-actions'},['Ask about','Change','Write tests for','Review'].map(intent=>
              button(intent,()=>{fileRequest={name:data.value.name,path:active.value,text:intent+' '+active.value+' '};go('workspace')},false,'usa-button--outline'))),
            !data.value.readOnly&&button('Edit file',()=>{draft.value=src;editing.value=true}),
            button('Refresh files',()=>act(refresh),false,'usa-button--outline')
          ])
        ])
      ]):null,
      names.length&&window.showDirectoryPicker?button('Export to folder…',()=>act(async()=>{
        const result=await exportTree(data.value);message.value='Exported this snapshot to '+result;
      }),editing.value):null,
      !demoSite&&names.length&&!data.value.readOnly?button('Export beside launcher',()=>act(async()=>{
        message.value='Exported to '+(await api('save',{name:data.value.name})).path;
      }),editing.value,'usa-button--outline'):null,
      names.length&&!window.showDirectoryPicker?h('p','Use Edge or Chrome for the folder picker, or /save DIRECTORY in the CLI.'):null,
      h('p',{role:'status'},message.value)
    ]);
  };
}};
