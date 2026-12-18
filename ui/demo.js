'use strict';
// Pages only. Keep files as data and never evaluate project content.
(()=>{
  const {runs,templates,about}=window.datasetSpud;
  const key='spudcode.pages.v1';
  let saved={projects:[],current:null},persistent=true,running=null,model='';
  let previous;
  try{previous=localStorage.getItem(key);saved=JSON.parse(previous)||saved}catch{persistent=false}
  function save(){
    if(!persistent)return;
    try{
      if(localStorage.getItem(key)!==previous)throw Error('Another tab changed this project library. Reload before continuing.');
      const next=JSON.stringify(saved);
      localStorage.setItem(key,next);
      previous=next;
    }catch(e){persistent=false;throw Error('Changes now last only in this tab. '+e.message)}
  }
  const current=()=>saved.projects.find(p=>p.name===saved.current);
  const project=p=>({
    get names(){return Object.keys(p.files)},
    snapshot:()=>({...p.files}),
    replace:files=>{p.files={...files};p.version++;p.updated=Date.now()},
    read:path=>p.files[path]
  });
  function edit(p,path,text){
    if(!Object.hasOwn(p.files,path)||typeof text!=='string')throw Error('Unknown file');
    if(new TextEncoder().encode(text).length>65536)throw Error('Maximum 64 KiB per file');
    if(p.files[path]===text)return false;
    p.undo={...p.files};
    project(p).replace({...p.files,[path]:text});
    return true;
  }
  function start(p,x){
    if(!p||!model)throw Error('Choose a project and a model first.');
    if(x.active!==p.threads.active||p.name!==x.name)throw Error('Session changed');
    const path=x.path||templates.find(t=>t.id===p.template)?.entry;
    if(path&&!Object.hasOwn(p.files,path))throw Error('Unknown file');
    const prompt=x.task;
    const client=practiceModel(prompt,path);
    const tools={brief:'Practice only. No execution.',schemas:[],project:project(p),execute(name,args){
      if(args.path!==path)throw Error('Unknown file');
      if(name==='read_file')return {ok:true,text:p.files[path]};
      if(name==='patch'&&p.files[path]===args.old_str){
        const changed=edit(p,path,args.new_str);
        return {ok:true,changed,text:'Practice comment added. Inspect the diff.'};
      }
      return {ok:false,text:'Exact match failed. Read the current file.'};
    }};
    if(path)tools.schemas=['read_file','patch'].map(name=>({type:'function',function:{name}}));
    const session=new SpudHarness.Session({inspect:true,model:client,tools,maxTurns:7,sink:e=>p.threads.append(e)});
    session.history=p.threads.resume(p.version);
    p.threads.append({kind:'task',text:prompt,at:Date.now()});
    running=session;
    session.run(prompt).catch(e=>p.threads.append({kind:'error',text:e.message})).finally(()=>{
      running=null;
      p.threads.remember(session.history,p.version);
      p.updated=Date.now();
      try{save()}catch(e){p.threads.append({kind:'error',text:e.message})}
    });
  }
  window.SpudDemo=async(action,x={})=>{
    const p=current();
    if(p&&!(p.threads instanceof SpudHarness.Threads))p.threads=new SpudHarness.Threads(p.threads);
    if(running&&['switch','thread','run','select','edit','restore','reset'].includes(action))throw Error('Finish or stop the active turn first.');
    switch(action){
      case 'about':return about;
      case 'milestones':return {rows:runs.map(r=>({id:r.id,app:r.app||'dating',model:r.model,mode:r.mode,provider:'Replay',...milestones.measure(r)}))};
      case 'tool-metrics':return {rows:runs.map(({id,app,model,score,events})=>({id,app,model,score,
        calls:events.flatMap((e,index)=>e.kind==='tool'?[{tool:e.name,ok:e.ok,seq:index+1,issue:e.issue}]:[])}))};
      case 'analytics':{
        const {analytics,shells,hunt}=window.datasetSpud;
        const scores=[...shells,...hunt].map(r=>({...r,source:'Published commands',study:'Published commands',stage:r.studyTag||'Sprint 51',provider:'openrouter',order:r.order||51}));
        return {rows:[...analytics,...scores]};
      }
      case 'runs':return {rows:runs,busy:false};
      case 'benchmark':return runs.find(r=>r.id===x.id);
      case 'templates':return {items:templates};
      case 'models':return {ids:[]};
      case 'select':if(running)throw Error('Stop the session first.');if(x.id!=='Eliza · 0B')throw Error('Only Eliza is available.');model=x.id;return {};
      case 'cancel':running?.cancel();return {};
      case 'run':start(p,x);return {};
      case 'thread':
        if(p.name!==x.name||p.threads.active!==x.active)throw Error('Session changed');
        p.threads.change(x);p.threads.resume(p.version);save();return {};
      case 'project':{
        const item=saved.projects.find(item=>item.name===x.name);
        if(!item)throw Error('This project is unavailable in this browser.');
        return {name:item.name,template:item.template,threads:new SpudHarness.Threads(item.threads).list,
          files:{...item.files},version:item.version,readOnly:item!==p};
      }
      case 'transcript':{
        const from=x.name?saved.projects.find(item=>item.name===x.name):p;
        if(!from)throw Error('This project is unavailable in this browser.');
        const t=new SpudHarness.Threads(from.threads).get(x.id);
        return {title:t.title,events:t.events};
      }
      case 'state':return {library:true,sessionLinks:true,name:p?.name,template:p?.template,files:Object.keys(p?.files||{}),persistent,
        mode:'browser',model,stack:templates.find(t=>t.id===p?.template)?.stack||'Conversation',chat:p?.template==='session',
        threads:p?.threads.list,active:p?.threads.active,busy:!!running,available:model==='Eliza · 0B'&&p?.template!=='session'?['read_file','patch']:[],
        events:SpudHarness.Threads.page(p?.threads.current.events||[],x),undo:!!p?.undo};
      case 'projects':return {items:saved.projects,root:persistent?'this browser only':'temporary tab memory'};
      case 'switch':{
        const name=x.name.trim();
        const old=saved.projects.find(item=>item.name.toLowerCase()===name.toLowerCase());
        if(x.open&&!old)throw Error('Missing project');
        if(!x.open){
          if(old||!/^\p{L}[\p{L}\p{N} _-]{0,59}$/u.test(name))throw Error('Choose a unique name beginning with a letter.');
          const t=templates.find(t=>t.id===x.id);
          if(!t&&x.id!=='session')throw Error('Unknown template');
          saved.projects.unshift({name,template:x.id,updated:Date.now(),version:1,files:{...t?.files},threads:new SpudHarness.Threads()});
        }
        if(old&&x.thread!=null){
          old.threads=new SpudHarness.Threads(old.threads);
          old.threads.change({op:'open',id:x.thread});
          old.threads.resume(old.version);
        }
        saved.current=old?.name||name;save();return {};
      }
      case 'read':return {content:p.files[x.path]};
      case 'diff':return {content:SpudHarness.diff(p.undo,p.files)};
      case 'restore':project(p).replace(p.undo);delete p.undo;p.threads.resume(p.version);save();return {};
      case 'snapshot':return {files:{...p?.files},version:p?.version,name:p?.name};
      case 'edit':
        if(!p||p.name!==x.name||p.version!==x.version)throw Error('Refresh this file first.');
        edit(p,x.path,x.content);p.threads.resume(p.version);save();return {};
      case 'reset':localStorage.removeItem(key);location.reload();return {};
      default:throw Error('Requires the installed app.');
    }
  };
})();
