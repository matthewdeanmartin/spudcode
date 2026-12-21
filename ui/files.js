'use strict';
function colorLine(line){
  const parts=line.split(/("[^"]*"|'[^']*'|#.*|\/\/.*|\b(?:const|let|return|export|from|import|function|if|else|def|class|async|await|test|SELECT|WHERE|FROM|end)\b)/g);
  return parts.map((p,i)=>i%2?h('span',{class:/^['"]/.test(p)?'literal':/^[#/]/.test(p)?'comment':'keyword'},p):p);
}
function fileLabel(files,n,short=false){
  const name=short&&n.includes('/')?n.slice(n.indexOf('/')+1):n;
  const text=files[n];
  return typeof text!=='string'||text.trim()?name:[name,h('strong',{class:'emptyFile'},text.length?' · Whitespace only':' · Empty')];
}
function fileTree(names,active,visit,disabled=false,files={}){
  const groups=[...new Set(names.map(n=>n.includes('/')?n.split('/')[0]:''))];
  const item=n=>button(fileLabel(files,n,true),()=>visit(n),disabled,'usa-button--unstyled '+(n===active?'selected':''));
  return h('div',{class:'tree'},groups.map(dir=>h('section',[
    h('strong',dir||'Project root'),...names.filter(n=>dir?n.startsWith(dir+'/'):!n.includes('/')).map(item)
  ])));
}
function sourceView(path,text,search){
  const find=search.value.toLowerCase();
  return [
    formControl('input',{type:'search',placeholder:'Find in file','aria-label':'Find in file',value:search.value,onInput:e=>search.value=e.target.value}),
    h('pre',{class:'code',key:path},text.split('\n').map((line,i)=>!find||line.toLowerCase().includes(find)?
      h('div',[h('small',i+1),...colorLine(line)]):null))
  ];
}
async function exportTree(data){
  const root=await window.showDirectoryPicker({mode:'readwrite'});
  const folder=(data.name||'SpudCode').replace(/[^\p{L}\p{N}_-]+/gu,'-')+'-'+crypto.randomUUID().slice(0,8);
  const target=await root.getDirectoryHandle(folder,{create:true});
  const extra=data.files['index.html']?.includes('vendor/spud-data.js')?
    (await api('artifact',{action:'dependencies',files:data.files})).files:{};
  for(const [file,content] of Object.entries({...data.files,...extra})){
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
  const symbol=ref(''),replacement=ref(''),line=ref('');
  function refactor(rename){
    const result=SpudHarness.refactor(draft.value,symbol.value.trim(),rename?replacement.value.trim():undefined,
      line.value?Number(line.value):undefined,data.value.task==='modular'||active.value.endsWith('.mjs'));
    if(rename)draft.value=result.content;
    message.value=(rename?'Renamed in draft. Review and save. ':'')+'Declaration and uses (line:column) · '+result.locations.slice(0,60).join(', ');
  }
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
    const src=files[active.value]||'';
    return panel('Project files',[
      data.value.readOnly?h('p',{class:'fileContext'},'Read-only snapshot. Open this project in the workspace to edit.'):null,
      !data.value.name&&status.value.library?h('div',{class:'sessionTools'},[
        h(SaveWork,{state:status.value,disabled:editing.value||status.value.busy}),h(SessionActions,{state:status.value})
      ]):null,
      !names.length?h('p',['No files available. ',link('projects','Open a project')]):null,
      !demoSite&&names.length&&!editing.value?h(ArtifactPanel,{artifact:data.value,filesView:true,key:data.value.version}):null,
      names.length?h('div',{class:'explorer'},[
        fileTree(names,active.value,visit,editing.value,files),
        h('div',{class:'source'},[
          h('div',{class:'tabs'},tabs.value.map(n=>button(fileLabel(files,n),()=>visit(n),editing.value,n===active.value?'':'usa-button--outline'))),
          !active.value?null:editing.value?h('div',[
            !demoSite&&/\.m?js$/.test(active.value)&&window.SpudHarness?.refactor?toolPanel('refactoring',[
              h('strong','JavaScript refactoring'),
              h('label',['Symbol',formControl('input',{value:symbol.value,onInput:e=>symbol.value=e.target.value})]),
              h('label',['Declaration line (optional)',formControl('input',{type:'number',min:1,value:line.value,onInput:e=>line.value=e.target.value})]),
              button('Find references',()=>act(()=>refactor(false)),!symbol.value.trim(),'usa-button--outline'),
              h('label',['New name',formControl('input',{value:replacement.value,onInput:e=>replacement.value=e.target.value})]),
              button('Rename in draft',()=>act(()=>refactor(true)),!symbol.value.trim()||!replacement.value.trim(),'usa-button--outline'),
              h('p','Current file only. Review before saving. References in HTML and other files stay unchanged.')
            ]):null,
            formControl('textarea',{rows:17,'aria-label':'Source',spellcheck:false,value:draft.value,onInput:e=>draft.value=e.target.value}),
            button('Save edit',()=>act(async()=>{
              const r=await api('edit',{name:data.value.name,version:data.value.version,path:active.value,content:draft.value});
              editing.value=false;await refresh();message.value=r.error||'Saved to project. Run checks again.';
            })),button('Cancel edit',()=>editing.value=false,false,'usa-button--outline')
          ]):h('div',[
            ...sourceView(active.value,src,search),
            data.value.readOnly?null:h('div',{class:'file-actions'},['Ask about','Change','Write tests for','Review'].map(intent=>
              button(intent,()=>{fileRequest={name:data.value.name,path:active.value,text:intent+' '+active.value+' '};go('workspace')},false,'usa-button--outline'))),
            !data.value.readOnly&&button('Edit file',()=>{symbol.value=replacement.value=line.value=message.value='';draft.value=src;editing.value=true}),
            button('Refresh files',()=>act(refresh),false,'usa-button--outline')
          ])
        ])
      ]):null,
      demoSite&&names.length&&window.showDirectoryPicker?button('Export to folder…',()=>act(async()=>{
        const result=await exportTree(data.value);message.value='Exported this snapshot to '+result;
      }),editing.value):null,
      h('p',{role:'status'},message.value)
    ]);
  };
}};
