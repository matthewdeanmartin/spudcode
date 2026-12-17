'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {access}=require('./browser');
const {Threads}=require('./threads');
const {Session}=require('./session');
const {clean}=require('./events');
const assets=new Map([
  ['/', ['index.html','text/html']],
  ['/milestones.js',['milestones.js','text/javascript']],
  ['/routes.js',['routes.js','text/javascript']],
  ['/shell.js',['shell.js','text/javascript']],
  ['/projects.js',['projects.js','text/javascript']],
  ['/files.js',['files.js','text/javascript']],
  ['/tool-report.js',['tool-report.js','text/javascript']],
  ['/milestone-report.js',['milestone-report.js','text/javascript']],
  ['/analytics.js',['analytics.js','text/javascript']],
  ['/bench.js',['bench.js','text/javascript']],
  ['/viewer.css',['viewer.css','text/css']],
  ['/viewer.js',['viewer.js','text/javascript']],
  ['/replay.js',['replay.js','text/javascript']],
  ['/app.js',['app.js','text/javascript']],
  ['/components.css',['vendor/uswds/components.css','text/css']],
  ...['sourcesanspro-regular-webfont','sourcesanspro-bold-webfont','Latin-Merriweather-Bold']
    .map(name=>['/'+name+'.woff2',['vendor/uswds/'+name+'.woff2','font/woff2']]),
  ['/style.css',['style.css','text/css']],
  ['/vue.js',['vendor/vue.js','text/javascript']]
]);

function workspace({tuningFile,router=new (require('./router').Router)(),strategy,library,prior,name,tools,model,fallback,mode,stack='python'},auth,previous){
  // A live reload replaces the workspace only when both sessions and benchmarks are idle.
  if(previous)for(const name of ['spud','hunt','shells'])delete require.cache[require.resolve('../../bench/'+name)];
  const info=require('./public').about();
  const recorded=require('../../ui/runs.json').concat(require('../../ui/template-runs.json'),require('../../ui/skill-runs.json'),require('../../ui/tdd-runs.json'),require('../../ui/suite-runs.json'),require('../../ui/bonsai-runs.json'));
  const metrics=require('./metrics');
  const archive=require('./archive').archive(path.resolve(__dirname,'../../.smallcode/benchmarks'));
  const published=metrics.published(recorded);
  const batches=new (require('./benchmarks').Benchmarks)(path.resolve(__dirname,'../../.smallcode/benchmarks/analytics'));
  const jobs=library&&new (require('./jobs').Jobs)(library);
  const bench=new (require('./benchmarks').Benchmarks)();
  const catalog=require('./catalog');
  let session=previous?.session??new Session({strategy,temporary:true,inspect:true,tools,model,fallback});
  if(previous)tools=session.tools;
  if(!previous&&library&&name)library.attach(session,name,prior);
  let localEndpoint=previous?.localEndpoint??(model.provider==='openrouter'?'http://127.0.0.1:18800/v1':model.endpoint);
  let selectedShell=previous?.selectedShell??tools.shell??process.env.SPUD_SHELL??'auto';
  let changing=false;
  const tuning=require('./tuning');
  const presets=new tuning.Presets(tuningFile);
  const startup=previous?.startup??tuning.defaults(selectedShell);
  let current=previous?.current||null;
  function applyProfile(p){
    current=p||null;
    selectedShell=(p||startup).shell;
    tuning.apply(session,p||startup);
  }
  function chooseProfile(){
    const p=presets.match(session.model.id);
    if(p||current)applyProfile(p);
  }
  if(!previous)chooseProfile();
  // Live development reloads retain the active project, transcript and model.
  if(previous&&session.constructor.name==='Session'){
    Object.setPrototypeOf(session,Session.prototype);
    if(session.model.constructor.name==='LocalModel')Object.setPrototypeOf(session.model,require('./model').LocalModel.prototype);
    if(session.model.provider==='openrouter'&&session.model.forModel&&router.status().ready){
      router.graniteTps=session.model.graniteTps;
      session.model=router.client(session.model.id);
    }
  }
  async function refreshTools(){
    if(!tools.worker||tools.commandTools)return;
    changing=true;
    try{
      const next=await require('./tools').toolbox({mode,stack:tools.stack,shell:selectedShell},undefined,tools);
      next.teach=tools.teach;
      session.observeWorker(next);
      session.tools=tools=next;
    }finally{changing=false}
  }
  function tuningState(){
    const id=session.model.id;
    return {items:presets.items,active:current?.id,modified:!!current&&JSON.stringify(current)!==JSON.stringify(presets.find(current.id)),group:tuning.group(id),preferred:presets.match(id)?.id,
      effective:{...startup,...session.tuning,shell:selectedShell,adaptive:session.adaptive,teach:!!(tools.teach??current?.teach)},
      startup,error:presets.error};
  }
  async function handle(req,res){
    const {origin,browser}=auth;
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    const json=(status,body)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(body));
    try{
      if(req.headers.host!==new URL(origin).host || (req.headers.origin && req.headers.origin!==origin))return json(403,{error:'Invalid origin'});
      if(req.method==='GET'&&assets.has(req.url)){
        const [file,type]=assets.get(req.url);
        const body=fs.readFileSync(path.join(__dirname,'../../ui',file));
        return res.writeHead(200,{'Content-Type':type.startsWith('text/')?type+'; charset=utf-8':type}).end(body);
      }
      if(await browser.authorize(req,res,json)!==true)return;
      const chunks=[];
      let size=0;
      for await(const part of req){
        if((size+=part.length)>(req.url==='/import-thread'?32*1024*1024:524288))return json(413,{error:'Request too large'});
        chunks.push(part);
      }
      const input=JSON.parse(Buffer.concat(chunks).toString());
      if(req.url==='/about')return json(200,info);
      if(jobs&&req.url==='/jobs')return json(200,{items:jobs.list()});
      if(jobs&&req.url==='/stop-job'){jobs.cancel(input.id);return json(200,{})}
      if(jobs&&req.url==='/job-session'){
        const job=jobs.get(input.id);
        const t=new Threads(library.read(job.name).threads).get(job.thread);
        return json(200,{title:job.name+' · '+t.title,events:t.events});
      }
      const reserved=session.name&&jobs?.active(session.name);
      if(reserved)session.detached=reserved;
      const threads=session.threads;
      const events=(threads||session.temporary).current.events;
      if(req.url==='/project'&&library){
        const saved=library.read(input.name);
        if(saved.name!==input.name)throw Error('Unknown project');
        const live=session.name===saved.name&&!session.detached;
        const conversations=live?session.threads:new Threads(saved.threads);
        const files=live?tools.project.snapshot():saved.files;
        return json(200,{name:saved.name,template:saved.template,threads:conversations.list,
          files,version:require('./revisions').digest(files),readOnly:!live});
      }
      if(req.url==='/transcript'){
        let source=threads||session.temporary;
        if(session.detached)source=new Threads(library.read(session.name).threads);
        if(input.name&&input.name!==session.name){
          if(!library)throw Error('No project library');
          source=new Threads(library.read(input.name).threads);
        }
        if(input.tempId&&(session.name||input.tempId!==session.tempId))throw Error('This temporary session is no longer open.');
        const t=source.get(input.id??source.active);
        return json(200,{title:source===session.temporary?'Temporary session':t.title,events:t.events});
      }
      if(req.url==='/state')return json(200,{
        detached:session.detached,background:!!jobs&&!session.model.demo,
        provider:session.model.provider||'local',router:router.status(),localEndpoint,
        tempId:session.name?undefined:session.tempId,hasWork:!!events.length||!!tools.project?.names.length,
        timing:Threads.timing(events,session.active),sessionLinks:true,canSave:!!(library&&tools.project),
        profiles:tuningState(),shell:selectedShell,adaptive:session.adaptive,strategy:session.strategy,tdd:session.supportsTdd,investigate:session.canInvestigate,guidance:tools.guidance,teach:tools.teach,threads:threads?.list,active:threads?.active,chat:!!tools.chat,
        mode,library:!!library,name:session.name,saveError:session.saveError,demo:!!session.model.demo,stack:tools.stack||stack,template:tools.contract?.id,verification:session.verification,revisions:session.revisions?.list(),undo:session.undoId,model:session.model.id||'Auto',endpoint:session.model.endpoint,
        busy:changing||!!session.active,pending:!!session.pending,available:tools.schemas.map(t=>t.function.name).filter(n=>session.strategy!=='investigate'||require('./investigation').permitted(n)),
        events:Threads.page(events,input),files:tools.project?.names||[]
      });
      if(req.url==='/templates')return json(200,{items:catalog.catalog.map(t=>({...t,files:catalog.filesFor(t.id)}))});
      if(req.url==='/milestones'){
        const rows=[];
        for(const r of [...bench.list(),...archive.list()]){
          if(r.status!=='finished'||r.providerError||!r.evidence||!['reader','password','kiosk','dating'].includes(r.app))continue;
          const {id,app,model,provider,mode,started}=r;
          const measures=r.milestones||require('../../ui/milestones').measure(bench.read(id));
          rows.push({id,app,model,provider,mode,started,...measures});
        }
        return json(200,{rows:rows.sort((a,b)=>b.started-a.started)});
      }
      if(req.url==='/tool-metrics'){
        const rows=archive.tools();
        for(const r of bench.list()){
          if(r.status!=='finished'||!r.evidence||metrics.dispatchFailed(r))continue;
          rows.push(require('./tool-metrics').report(bench.read(r.id)));
        }
        return json(200,{rows});
      }
      if(req.url==='/analytics'){
        const rows=[...bench.list(),...batches.list()];
        const personal=metrics.personal(rows);
        return json(200,{rows:archive.link([...published,...personal]),excluded:rows.length-personal.length});
      }
      if(req.url==='/runs')return json(200,{rows:[...bench.list(),...archive.list(),...archive.link(recorded).map(({events,...row})=>row)],busy:!!bench.active});
      if(req.url==='/benchmark'){
        if(typeof input.id!=='string')throw Error('Choose a recording');
        if(input.id.startsWith('batch-'))return json(200,archive.read(input.id));
        const row=recorded.find(r=>r.id===input.id);
        return json(200,row?archive.link([row])[0]:bench.read(input.id));
      }
      if(req.url==='/stop-bench'){bench.cancel();return json(200,{})}
      if(['/start-bench','/run','/resume','/background'].includes(req.url)&&session.model.provider==='openrouter'&&
          (input.provider!=='openrouter'||input.selected!==session.model.id))throw Error('Cloud model changed. Refresh before sending.');
      if(req.url==='/start-bench'){
        if(mode!=='sandbox'||session.model.demo||process.env.CI||process.env.GITHUB_ACTIONS)throw Error('Requires an installed sandbox outside CI');
        if(changing||session.active)throw Error('Session busy');
        const profile=input.profileId?presets.find(input.profileId):undefined;
        if(input.profileId&&!profile)throw Error('Unknown profile');
        return json(202,bench.start(session.model.endpoint,{...input,profile},session.model));
      }
      if(changing)return json(409,{error:'Loading project'});
      if(req.url==='/cancel'){session.cancel();return json(200,{})}
      if(req.url==='/read'&&tools.project)return json(200,{content:tools.project.read(input.path)});
      if(req.url==='/projects')return library?json(200,{items:library.list(),root:library.root}):json(409,{error:'This preview has no project library. Start SpudCode with make web to save projects.'});
      if(session.detached&&!['/switch','/models','/provider','/router-models','/select'].includes(req.url))
        return json(409,{error:'Reopen the project from Jobs after the background task ends.'});
      if(session.active)return json(409,{error:'Task already running'});
      if(req.url==='/import-thread'&&threads){
        if(session.name!==input.name||threads.active!==input.active)throw Error('Session changed. Refresh first.');
        session.importTranscript(input.data);
        return json(200,{});
      }
      if(req.url==='/thread'&&threads){
        if(input.active&&(session.name!==input.name||threads.active!==input.active))throw Error('Project or session changed. Refresh first.');
        session.changeThread(input);
        return json(200,{});
      }

      if(req.url==='/attach'&&library&&tools.project&&!session.name){
        if(input.tempId!==session.tempId)throw Error('Temporary session changed.');
        changing=true;
        try{
          const saved=library.read(input.name);
          const next=await require('./tools').toolbox({mode,shell:selectedShell,stack:saved.stack,template:saved.template});
          const target=new Session({inspect:true,model:session.model,tools:next,fallback:session.fallback});
          library.attach(target,saved.name,saved);
          const files=tools.project.snapshot();
          if(Object.keys(files).length&&(next.chat||next.stack!==tools.stack))
            throw Error('To keep these files, choose a project with the same language or save a new project.');
          const original=next.project.snapshot();
          for(const [path,body] of Object.entries(files)){
            if(Object.hasOwn(original,path)&&original[path]!==body)
              throw Error('Cannot overwrite '+path+'. Save a new project to keep both versions.');
            next.project.write(path,body);
          }
          const before=target.revisions.items.at(-1).id;
          if(target.revisions.capture('Attached files').id!==before)target.undoId=before;
          target.threads.create(target.threads.title(input.title));
          target.history=[];
          next.notes?.clear();
          for(const e of events)target.threads.append(e);
          if(Object.keys(original).every(k=>original[k]===files[k])){
            target.history=session.history;
            for(const [k,v] of tools.notes||[])next.notes?.set(k,v);
          }else target.emit('warning',{text:'Attached to a different file set. Previous messages are visible. Model context starts fresh.'});
          target.persist();
          if(target.saveError)throw Error(target.saveError);
          session=target;tools=next;if(current)tuning.apply(session,current);
          return json(200,{});
        }finally{changing=false}
      }
      if(req.url==='/switch'&&library&&tools.project){
        if(session.saveError||(!session.name&&(tools.project.names.length||events.length)))throw Error('Save the current work before switching.');
        changing=true;
        try{
          const saved=input.open?library.read(input.name):null;
          const next=await require('./tools').toolbox({mode,shell:selectedShell,stack:saved?.stack||'python',template:saved?saved.template:input.id});
          const nextSession=new Session({inspect:true,model:session.model,tools:next,fallback:session.fallback,temporary:true});
          library.attach(nextSession,input.name,saved);
          if(input.open&&input.thread!=null&&input.thread!==nextSession.threads.active)
            nextSession.changeThread({op:'open',id:input.thread});
          tools=next;session=nextSession;if(current)tuning.apply(session,current);
          return json(200,{});
        }finally{changing=false}
      }
      if(req.url==='/name'&&library&&!session.name){
        if(input.tempId&&input.tempId!==session.tempId)throw Error('Temporary session changed.');
        library.attach(session,input.name);
        return json(200,{});
      }
      if(req.url==='/template'){
        if(session.name||!tools.project||tools.project.names.length||events.length||tools.contract)
          return json(409,{error:'Choose a template in a new, empty workspace.'});
        changing=true;
        try{
          const next=await require('./tools').toolbox({mode,shell:selectedShell,template:catalog.get(input.id).id});
          const created=new Session({inspect:true,model:session.model,tools:next,fallback:session.fallback,temporary:true});
          if(library)library.attach(created,input.name);
          session=created;if(current)tuning.apply(session,current);
          tools=next;
          return json(200,{});
        }finally{changing=false}
      }
      if(req.url==='/snapshot'&&tools.project)return json(200,{files:tools.project.snapshot(),name:session.name,version:require('./revisions').digest(tools.project.snapshot())});
      if(req.url==='/edit'&&tools.project&&!tools.chat){
        if(input.name&&input.name!==session.name)throw Error('Project changed. Refresh first.');
        if(input.version!==require('./revisions').digest(tools.project.snapshot()))throw Error('Project changed. Reopen before editing.');
        session.manualEdit(input.path,()=>tools.project.write(input.path,input.content));
        return json(200,{error:session.saveError});
      }
      if(req.url==='/check')return json(200,await session.verify());
      if(req.url==='/diff'&&session.revisions)return json(200,{content:session.revisions.diff(input.id)});
      if(req.url==='/restore'&&session.revisions){
        session.restore(input.id);
        return json(200,{});
      }
      if(req.url==='/save'&&tools.project&&!tools.chat){
        if(input.name!=null&&session.name!==input.name)throw Error('Project changed. Reopen before exporting.');
        return json(200,{path:tools.project.save()});
      }
      if(req.url==='/tuning'){
        if(bench.active||session.model.demo||input.model!==(session.model.id||'Auto'))throw Error('Refresh the model selection first.');
        await refreshTools();
        if(input.action==='use'){
          if(input.id&&!presets.find(input.id))throw Error('Unknown profile');
          applyProfile(presets.find(input.id));
        }else{
          const id=presets.change(input.action,input,session.model.id);
          if(input.action==='save')applyProfile(presets.find(id));
          if(input.action==='prefer'&&input.id)applyProfile(presets.find(id));
          if(input.action==='delete'&&current?.id===id)applyProfile(null);
        }
        return json(200,tuningState());
      }
      if(req.url==='/shell'){
        if(input.name!==session.name||mode!=='sandbox'||bench.active)throw Error('Choose an idle sandbox workspace');
        require('./shells').select(input.shell,tools.stack);
        await refreshTools();
        tools.setShell?.(input.shell);
        selectedShell=input.shell;
        if(current)current={...current,shell:selectedShell};
        return json(200,{});
      }
      if(req.url==='/batching'){
        if(input.name!==session.name||typeof input.enabled!=='boolean')throw Error('Refresh the project');
        session.adaptive=input.enabled;
        if(current)current={...current,adaptive:input.enabled};
        return json(200,{});
      }
      if(req.url==='/strategy'){
        if(session.name!==input.name||threads?.active!==input.active)throw Error('Session changed. Refresh first.');
        session.setStrategy(input.strategy);
        return json(200,{});
      }
      if(req.url==='/guidance'&&tools.guidance){
        if(typeof input.enabled!=='boolean'||session.name!==input.name)throw Error('Refresh project');
        tools.teach=input.enabled;
        if(current)current={...current,teach:input.enabled};
        return json(200,{});
      }
      if(req.url==='/router-models')return json(200,{ids:await router.models(new AbortController().signal)});
      if(req.url==='/provider'){
        if(session.model.demo||bench.active)throw Error('Provider is busy or locked');
        const cloud=input.provider==='openrouter';
        const client=cloud?router.client(input.id):new (require('./model').LocalModel)(input.endpoint);
        const previous=session.model;
        const ids=await client.models(new AbortController().signal);
        if(session.model!==previous||session.active||changing||bench.active)throw Error('Session changed');
        if(cloud&&!ids.includes(client.id))throw Error('Choose a listed OpenRouter model.');
        if(!cloud)localEndpoint=client.endpoint;
        if(cloud&&input.graniteTps!=null)router.graniteTps=require('./projection').rate(input.graniteTps);
        await refreshTools();
        if(!cloud&&ids.length===1)client.id=ids[0];
        session.model=client;
        chooseProfile();
        session.fallback=cloud?null:fallback;
        session.pending=null;
        return json(200,{ids});
      }
      if(req.url==='/models'){
        const client=session.model,ids=await client.models(new AbortController().signal);
        if(client===session.model&&!client.id&&ids.length===1&&!session.active&&!changing&&!bench.active){
          await refreshTools();client.id=ids[0];chooseProfile();
        }
        return json(200,{ids});
      }
      if(req.url==='/select'){
        const previous=session.model;
        const ids=await previous.models(new AbortController().signal);
        if(changing||session.model!==previous||session.active||!ids.includes(input.id))throw Error('Model unavailable');
        await refreshTools();
        session.model.id=input.id;
        chooseProfile();
        return json(200,{});
      }
      if(req.url==='/run'||req.url==='/resume'||req.url==='/background'){
        if(bench.active)throw Error('Benchmark busy');
        if((input.tempId&&(session.name||input.tempId!==session.tempId))||(input.active&&(threads?.active!==input.active||session.name!==input.name)))throw Error('Session changed. Refresh first.');
        if(!session.model.id&&Object.keys(presets.rules).length){
          await refreshTools();
          changing=true;
          try{await session.model.connect(new AbortController().signal);chooseProfile()}finally{changing=false}
        }
        const resume=req.url==='/resume';
        let task=resume?session.pending:input.task;
        if(!resume&&input.path){
          if(!tools.project?.names.includes(input.path))throw Error('File is no longer available');
          task='Focus file: '+input.path+' (read with tools as needed).\n'+task;
        }
        if(typeof task!=='string'||!task.trim()||Buffer.byteLength(task)>32768)throw Error('Expected task up to 32 KiB');
        if(req.url==='/background'){
          if(!jobs||!threads||input.name!==session.name||input.active!==threads.active)throw Error('Choose a saved session.');
          changing=true;
          try{return json(202,await jobs.start(session,mode,task))}finally{changing=false}
        }
        if(resume&&session.fallback){
          await fallback.connect(new AbortController().signal);
          if(session.active||task!==session.pending)throw Error('Session changed');
          session.model=fallback;chooseProfile();
        }
        session.run(task).catch(e=>session.emit('error',{text:clean(e.message)}));
        return json(202,{});
      }
      return json(404,{error:'Unknown request'});
    }catch(e){return json(400,{error:clean(e.message)})}
  }
  return {handle,close(){bench.cancel();session.cancel()},
    idle:()=>!changing&&!bench.active&&!session.active,
    snapshot:()=>({session,localEndpoint,selectedShell,startup,current})};
}

async function listen(options){
  const {port=0,launch}=options;
  const auth={};
  const app=workspace(options,auth);
  const server=http.createServer(app.handle);
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  auth.origin='http://127.0.0.1:'+server.address().port;
  auth.browser=access(auth.origin,launch);
  return {url:auth.browser.issue(),close(){app.close();server.close();server.closeAllConnections()}};
}
module.exports={listen,workspace};
