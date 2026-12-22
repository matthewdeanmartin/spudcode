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
  ['/progress.js',['progress.js','text/javascript']],
  ['/routes.js',['routes.js','text/javascript']],
  ['/shell.js',['shell.js','text/javascript']],
  ['/help.js',['help.js','text/javascript']],
  ['/modular.js',['modular.js','text/javascript']],
  ['/applets.js',['applets.js','text/javascript']],
  ['/projects.js',['projects.js','text/javascript']],
  ...['artifact','artifacts','applet-client','providers','gallery','browser-work','new-project'].map(file=>['/'+file+'.js',[file+'.js','text/javascript']]),
  ['/files.js',['files.js','text/javascript']],
  ['/tool-report.js',['tool-report.js','text/javascript']],
  ['/milestone-report.js',['milestone-report.js','text/javascript']],
  ['/analytics.js',['analytics.js','text/javascript']],
  ['/bench-studio.js',['bench-studio.js','text/javascript']],
  ['/bench.js',['bench.js','text/javascript']],
  ['/viewer.css',['viewer.css','text/css']],
  ['/viewer.js',['viewer.js','text/javascript']],
  ['/replay.js',['replay.js','text/javascript']],
  ['/app.js',['app.js','text/javascript']],
  ...require('./ui-assets'),
  ['/style.css',['style.css','text/css']],
  ['/vue.js',['vendor/vue.js','text/javascript']]
]);

function workspace({benchmarkRoot=path.resolve(__dirname,'../../.smallcode/benchmarks'),runsRoot,browserStart=false,tuningFile,router=new (require('./router').Router)(),strategy,library,prior,name,tools,model,fallback,mode,stack='python'},auth,previous){
  // A live reload replaces the workspace only when both sessions and benchmarks are idle.
  if(previous?.router)router=previous.router;
  if(previous)for(const name of ['spud','hunt','shells'])delete require.cache[require.resolve('../../bench/'+name)];
  const info=require('./public').about();
  const recorded=require('../../ui/runs.json').concat(require('../../ui/template-runs.json'),require('../../ui/skill-runs.json'),require('../../ui/tdd-runs.json'),require('../../ui/suite-runs.json'),require('../../ui/bonsai-runs.json'));
  const artifacts=require('./artifacts').serviceFor(()=>auth.origin,previous?.artifacts?.resources);
  const metrics=require('./metrics');
  const archive=require('./archive').archive(benchmarkRoot);
  const published=metrics.published(recorded);
  const batches=new (require('./benchmarks').Benchmarks)(path.join(benchmarkRoot,'analytics'));
  const jobs=library&&new (require('./jobs').Jobs)(library);
  const bench=new (require('./benchmarks').Benchmarks)(runsRoot);
  const catalog=require('./catalog');
  const records=require('./project-records');
  const installer=previous?.installer||require('./model-setup').setup();
  const remembered=previous?.remembered||new Map();
  const keyFor=m=>m.provider==='openrouter'?'openrouter':m.endpoint||'local';
  function remember(m){if(m.id)remembered.set(keyFor(m),m.id)}
  function localClient(endpoint){
    if(session.model.provider!=='openrouter'&&(!endpoint||endpoint===session.model.endpoint))return session.model;
    return new (require('./model').LocalModel)(endpoint||localEndpoint);
  }
  const types=require('./project-types'),turns=require('./browser-turn').turns();
  // The local host reloads src between requests. Refresh the browser module
  // allowlist too, since its builder lives outside that watched directory.
  if(previous)delete require.cache[require.resolve('../../scripts/browser-session.cjs')];
  const bundle=require('../../scripts/browser-session.cjs')();
  const projectMode=p=>types.execution(mode,p);
  const legacy=require('./legacy-import');
  const archived=p=>browserStart&&legacy.archive(p);
  const offered=()=>types.list(mode).filter(t=>!browserStart||t.env==='conversation'||t.env==='browser'&&t.target!=='wasm');
  let session=previous?.session??new Session({strategy,temporary:true,inspect:true,tools,model,fallback});
  if(previous)tools=session.tools;
  if(!previous&&library&&name)library.attach(session,name,prior);
  let localEndpoint=previous?.localEndpoint??(model.provider==='openrouter'?'http://127.0.0.1:18800/v1':model.endpoint);
  let selectedShell=previous?.selectedShell??(tools.runtime?undefined:tools.shell)??process.env.SPUD_SHELL??'auto';
  let changing=false;
  const tuning=require('./tuning');
  const presets=new tuning.Presets(tuningFile);
  const optimizer=new (require('./tuning-job').TuningJob)(bench,router);
  const startup=previous?.startup??tuning.defaults(selectedShell);
  let current=previous?.current||null;
  let sample=previous?.sample||null;
  function applyEffective(){
    const harness=presets.find(session.options?.presetId)||current||startup;
    tuning.apply(session,{...harness,shell:session.options?.presetId?harness.shell:selectedShell,sampling:sample?.sampling||harness.sampling});
    session.tuning.editingMode=(tools.browserJS||tools.wholeFiles||['site','web','page'].includes(session.runtime?.target))?session.options?.editingMode||harness.editingMode||'tools':'tools';
    if(sample)Object.assign(session.tuning,{samplingProfile:sample.name,samplingId:sample.id,samplingVersion:sample.version});
  }
  function applyProfile(p){
    current=p||null;
    selectedShell=(p||startup).shell;
    applyEffective();
  }
  function enterProject(){
    // Re-evaluate only automatic defaults when the execution target changes.
    if(current?.target==='site'||(session.runtime?.target==='site'&&(!current||current.origin==='bundled'))){
      const m=session.model;
      applyProfile(presets.recommend(m.id,m.provider,m.endpoint,session.runtime?.target));
    }else if(current||sample||session.options?.presetId)applyEffective();
  }
  function chooseProfile(){
    const id=session.model.id;
    const p=presets.recommend(id,session.model.provider,session.model.endpoint,session.runtime?.target);
    const previousSample=sample;
    sample=presets.match(id,'sampling')||null;
    if(p||current||session.options?.presetId)applyProfile(p);
    else if(previousSample||sample)applyEffective();
  }
  if(!previous)chooseProfile();
  // Live development reloads retain the active project, transcript and model.
  if(previous&&session.constructor.name==='Session'){
    Object.setPrototypeOf(session,Session.prototype);
    if(library&&session.name&&!session.updateMetadata)
      library.attach(session,session.name,{token:session.diskToken()});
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
    const recommendation=presets.recommend(id,session.model.provider,session.model.endpoint,session.runtime?.target);
    return {canTune:mode==='sandbox'&&!session.model.demo&&!process.env.CI&&!process.env.GITHUB_ACTIONS&&!!id,
      items:[...presets.items,...tuning.bundled,...tuning.websites],history:presets.history.map(({id,version})=>({id,version})),recommendation:recommendation?.id,
      exact:presets.rules[tuning.target(id,session.model.provider,session.model.endpoint)],pinned:session.options?.presetId,
      active:current?.id,sample:sample?.id,samplingPreference:presets.match(id,'sampling')?.id,harnessPreference:presets.match(id,'harness')?.id,modified:!!current&&JSON.stringify(current)!==JSON.stringify(presets.find(current.id)),group:tuning.group(id),preferred:presets.match(id)?.id,
      effective:{...startup,...session.tuning,shell:selectedShell,adaptive:session.adaptive,teach:!!(tools.teach??current?.teach)},
      startup,error:presets.error};
  }
  async function handle(req,res){
    const {origin,browser}=auth;
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-src 'self' http://127.0.0.1:*; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    const json=(status,body)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(body));
    try{
      if(req.headers.host!==new URL(origin).host || (req.headers.origin && req.headers.origin!==origin))return json(403,{error:'Invalid origin'});
      if(req.method==='GET'&&require('./handbook').matches(req.url))return require('./handbook').serve(req,res);
      if(req.method==='GET'&&req.url==='/session.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(bundle);
      if(req.method==='GET'&&/^\/gallery\/[a-z-]+\.png$/.test(req.url)&&
        require('../../bench/office/web/gallery').items.some(item=>item.thumbnail===req.url)){
        return res.writeHead(200,{'Content-Type':'image/png'}).end(fs.readFileSync(path.join(__dirname,'../../ui',req.url)));
      }
      if(req.method==='GET'&&assets.has(req.url)){
        const [file,type]=assets.get(req.url);
        const body=fs.readFileSync(path.join(__dirname,'../../ui',file));
        return res.writeHead(200,{'Content-Type':type.startsWith('text/')?type+'; charset=utf-8':type}).end(body);
      }
      if(await browser.authorize(req,res,json)!==true)return;
      const chunks=[];
      let size=0;
      for await(const part of req){
        if((size+=part.length)>(['/import-thread','/save-recording','/recover','/browser-chat','/browser-save'].includes(req.url)?32*1024*1024:req.url==='/artifact'?2*1024*1024:524288))return json(413,{error:'Request too large'});
        chunks.push(part);
      }
      const input=JSON.parse(Buffer.concat(chunks).toString());
      if(req.url==='/skill-pack')return json(200,require('./skill-pack').handle(input));
      if(req.url==='/bench-pack')return json(200,require('./bench-pack').handle(input,library?.root));
      if(req.url==='/lint-js')return json(200,{text:require('./js-lint').lint(input.source,!!tools.modular)});
      if(req.url==='/about')return json(200,info);
      if(jobs&&req.url==='/jobs')return json(200,{items:jobs.list()});
      if(jobs&&req.url==='/stop-job'){jobs.cancel(input.id);return json(200,{})}
      if(jobs&&req.url==='/job-session'){
        const job=jobs.get(input.id);
        const t=new Threads(library.read(job.name).threads).get(job.thread);
        return json(200,{title:job.name+' · '+t.title,events:t.events,artifact:t.artifact,checkpoint:t.checkpoint,schemaVersion:2});
      }
      const reserved=session.name&&jobs?.active(session.name);
      if(reserved)session.detached=reserved;
      const threads=session.threads;
      const events=(threads||session.temporary).current.events;
      const hasWork=!!tools.project?.names.length||!!events.length||!!session.temporary?.items.some(t=>t.events.length);
      if(['/browser-chat','/browser-save','/browser-abort'].includes(req.url))return json(200,await turns.handle(session,req.url,input));
      if(req.url==='/recover'&&library)return json(200,records.recover(require('./schema').recording(input.record)));
      if(req.url==='/project-types')return json(200,{items:offered()});
      if(req.url==='/gallery'){
        const gallery=require('../../bench/office/web/gallery');
        if(input.app==='office')return json(200,require('./office').artifact());
        if(input.app==='spreadsheet')return json(200,require('./spreadsheet')());
        if(input.app==='reader')return json(200,require('./reader')());
        if(input.app)return json(200,gallery.reference(input.app));
        const apps=new Map(gallery.items.map(item=>[item.id,item]));
        const rows=[...bench.list(),...archive.list(gallery.recording)].filter(r=>apps.has(r.app)&&
          (r.status==='running'||r.rubric?.replace(/-whole$/,'')===apps.get(r.app).rubric))
          .map(({id,app,model,provider,score,started,status,providerError,noResponse})=>
            ({id,app,model,provider,score,started,status,failed:!!(providerError||noResponse)}));
        return json(200,{items:gallery.items,rows});
      }
      if(req.url==='/office-tasks')return json(200,{items:require('../../bench/office/web/catalog').catalog});
      if(req.url==='/artifact'){
        const controller=new AbortController();
        res.on('close',()=>controller.abort());
        return json(200,await artifacts.handle(input,{library,model:session.model,mode,signal:controller.signal}));
      }
      if(req.url==='/recent'){
        const sessions=library?.recent()||[];
        const attempts=[...bench.list(),...archive.list()].filter(r=>r.evidence&&r.status==='finished')
          .sort((a,b)=>b.started-a.started).slice(0,6).map(({id,model,app,started})=>({id,model,app,at:started}));
        return json(200,{sessions,attempts});
      }
      if(req.url==='/candidate'&&library){
        const item=library.read(input.name).candidates?.find(c=>c.id===input.id);
        if(!item)throw Error('Saved candidate unavailable');
        return json(200,item.record);
      }
      if(req.url==='/convert-project'&&library&&browserStart)return json(200,await legacy.copy(library,input,session.model));
      if(req.url==='/project-git'&&library){
        const saved=library.read(input.name);
        if(!saved.runtime||saved.runtime.target==='docker'||saved.token!==input.projectToken)
          throw Error('Reopen the saved browser project before reviewing Git changes.');
        const git=require('./project-git').managed(library.root,saved);
        if(input.action==='status')return json(200,await git.preview(input.paths));
        if(input.action==='commit')return json(200,await git.commit(input));
        if(input.action==='push')return json(200,await git.push(input));
        throw Error('Choose a Git action.');
      }
      if(req.url==='/project'&&library){
        const saved=library.read(input.name);
        if(saved.name!==input.name)throw Error('Unknown project');
        const live=session.name===saved.name&&!session.detached;
        const conversations=live?session.threads:new Threads(saved.threads);
        const files=live?tools.project.snapshot():saved.files;
        const lastModel=conversations.items.map(t=>t.events.findLast(e=>e.kind==='model'&&e.id))
          .filter(Boolean).sort((a,b)=>b.at-a.at)[0];
        return json(200,{archived:archived(saved),convertible:archived(saved)&&!!legacy.conversion(saved),name:saved.name,stack:saved.stack,template:saved.template,threads:conversations.list,environment:saved.environment,runtime:saved.runtime,...saved.runtime,
          token:saved.token,options:{teach:live?!!tools.teach:startup.teach,...saved.options},candidates:records.list(saved),mode:projectMode(saved),
          lastModel:lastModel&&{id:lastModel.id,provider:lastModel.provider,at:lastModel.at},
          starter:!!saved.baseline&&require('./revisions').digest(files)===require('./revisions').digest(saved.baseline),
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
        return json(200,{title:source===session.temporary?'Temporary session':t.title,events:t.events,artifact:t.artifact,checkpoint:t.checkpoint,schemaVersion:2});
      }
      if(req.url==='/browser-keep'){
        const thread=(session.threads||session.temporary)?.current;
        if(session.active||!thread?.offer||thread.offer.id!==input.id)throw Error('Refresh the current session.');
        delete thread.offer;session.persist?.();
        if(session.saveError)throw Error(session.saveError);
        return json(200,{});
      }
      if(req.url==='/state')return json(200,{
        continuation:require('./continuation').current(session),
        benchmark:bench.active?bench.current?.id:undefined,serverMode:mode,browserStart,extras:types.extras,
        projectPreference:session.options?.preferred,override:threads?.current.connection,
        detached:session.detached,environment:session.environment,runtime:session.runtime,editingMode:session.unguided||tools.modular?'tools':session.options?.editingMode||session.tuning.editingMode,background:!browserStart&&!!jobs&&!session.model.demo&&!session.runtime,
        provider:session.model.provider||'local',router:router.status(),localEndpoint,
        tempId:session.name?undefined:session.tempId,hasEvents:!!events.length,hasArtifact:!!(threads||session.temporary)?.current.artifact,hasWork,hasContext:!!session.history.length,temporarySessions:session.temporary?.items.length,
        timing:Threads.timing(events,session.active),sessionLinks:true,canSave:!!(library&&tools.project),
        profiles:tuningState(),shell:tools.shell||selectedShell,adaptive:session.adaptive,strategy:session.strategy,canLoop:session.canLoop,hasInteractionCheck:!!session.options?.browser?.checks,agent:session.canAgent,scripts:session.canScript,tdd:session.supportsTdd,investigate:session.canInvestigate,guidance:tools.guidance,teach:tools.teach,threads:threads?.list,active:threads?.active,chat:!!tools.chat,
        mode:projectMode(session),library:!!library,name:session.name,saveError:session.saveError,demo:!!session.model.demo,stack:tools.stack||stack,template:session.runtime?types.templateId(session.runtime):tools.contract?.id,verification:session.verification,revisions:session.revisions?.list(),undo:session.undoId,model:session.model.id||'Auto',endpoint:session.model.endpoint,
        modelLabel:session.model.provider==='openrouter'?require('./model-picks')([session.model.id])[0]?.label:undefined,
        busy:changing||!!session.active,pending:!!session.pending,available:session.availableTools.map(t=>t.function.name),
        events:Threads.page(events,input),files:tools.project?.names||[]
      });
      if(req.url==='/templates')return json(200,{items:catalog.catalog.map(t=>({...t,files:catalog.filesFor(t.id)}))});
      if(req.url==='/milestones'){
        const rows=[];
        for(const r of [...bench.list(),...archive.list()]){
          if(r.status!=='finished'||r.providerError||!r.evidence||['shell','hunt'].includes(r.mode)||metrics.dispatchFailed(r))continue;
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
        return json(200,require('./inventory').inventory(archive,published,bench.list(),batches.list(),
          require('../../bench/results/harness-trends.json')));
      }
      if(req.url==='/runs')return json(200,{rows:[...bench.list(),...archive.list(),...archive.link(recorded).map(({events,...row})=>row)],busy:!!bench.active,queue:bench.queue});
      if(req.url==='/benchmark'){
        if(typeof input.id!=='string')throw Error('Choose a recording');
        if(input.id.startsWith('batch-'))return json(200,archive.read(input.id));
        const row=recorded.find(r=>r.id===input.id);
        return json(200,row?archive.link([row])[0]:bench.read(input.id));
      }
      if(req.url==='/auto-tune'){
        const model=session.model;
        if(!tuningState().canTune||input.model!==model.id||input.provider!==(model.provider||'local')||
          input.endpoint!==model.endpoint)throw Error('Refresh and select a model in the installed sandbox.');
        const job=optimizer.status(model);
        if(input.action==='status')return json(200,job||{});
        if(input.action==='pause'&&job&&input.id===job.id){optimizer.pause();return json(200,optimizer.status(model))}
        if(changing||session.active||bench.active||optimizer.active)throw Error('Workspace busy.');
        if(input.action==='probe'){
          const cloud=model.provider==='openrouter';
          const ids=await model.models(new AbortController().signal,'whole-files');
          if(!ids.includes(model.id)||model!==session.model)throw Error('Select a connected model first.');
          const entry=cloud?router.catalog.get(model.id):null;
          const preset=presets.recommend(model.id,model.provider,model.endpoint,session.runtime?.target);
          const textOnly=entry&&!entry.supported_parameters?.includes('tools');
          const mode=textOnly?'whole-files':preset?.editingMode||'tools';
          return json(200,{editingMode:mode,profile:!textOnly||preset?.editingMode===mode?preset?.id:null,
            reason:textOnly?'The provider does not advertise tool support.':preset?.reason||(
              preset?'Using your saved preference.':entry?'The provider advertises tool support.':'The local model list does not confirm tool support. Start with tools and switch if calls fail.')});
        }
        if(input.action==='start')return json(202,optimizer.start(model,input));
        if(input.action==='apply'&&job?.state==='finished'&&!job.applied&&job.winner!=null&&input.id===job.id){
          const profile=require('./search').profile(job.cells[job.winner],job.winner);
          profile.name='Tuned '+model.id.split('/').pop().slice(0,26)+' '+job.id.slice(0,8);
          const evidence={job:job.id,summary:job.message,validation:job.validation};
          const id=presets.change('save',{profile},model.id,model.provider,model.endpoint,evidence);
          presets.change('exact',{id,scope:'harness'},model.id,model.provider,model.endpoint);
          chooseProfile();
          optimizer.job.applied=id;optimizer.save();
          return json(200,{...job,applied:id});
        }
        throw Error('Select a validated result.');
      }
      if(req.url==='/stop-attempt'){bench.cancelAttempt(input.queue,input.index);return json(200,{})}
      if(req.url==='/stop-bench'){if(input.id&&bench.current?.id!==input.id)throw Error('Run changed');optimizer.pause();bench.cancel();return json(200,{})}
      if(req.url==='/readiness'&&!session.model.demo){
        if(changing||bench.active||optimizer.active||session.active)throw Error('Finish active work before testing a model.');
        const controller=new AbortController();
        res.once('close',()=>controller.abort());
        return json(200,await require('./readiness').check(input,router,AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])));
      }
      if(req.url==='/credentials'&&!session.model.demo){
        if(changing||bench.active||optimizer.active||session.active)throw Error('Finish the running job before changing credentials.');
        return json(200,await router.credentials(input));
      }
      if(req.url==='/discovery'&&!session.model.demo)return json(200,{services:await require('./discovery').inventory()});
      if(req.url==='/model-setup'&&!session.model.demo){
        if(input.action==='files')return json(200,installer.scanFiles(input.folder));
        if(input.action==='shutdown'){
          if(bench.active||session.active||optimizer.active)throw Error('Finish active work before stopping a server.');
          return json(200,installer.shutdown(input.endpoint));
        }
        if(input.action==='start')return json(200,installer.start(input));
        if(input.action==='stop')installer.stop();
        return json(200,installer.status());
      }
      if(req.url==='/provider-models'){
        const cloud=input.provider==='openrouter';
        const client=cloud?router:localClient(input.endpoint);
        const ids=await client.models(new AbortController().signal,input.editingMode);
        const key=cloud?'openrouter':keyFor(client);
        const preferred=session.model&&keyFor(session.model)===key?session.model.id:remembered.get(key);
        return json(200,{ids,picks:cloud?require('./model-picks')(ids):undefined,preferred:preferred||(cloud?router.status().model:undefined),endpoint:client.endpoint});
      }
      if(['/run','/resume','/background'].includes(req.url)&&session.model.provider==='openrouter'&&
          (input.provider!=='openrouter'||input.selected!==session.model.id))throw Error('Cloud model changed. Refresh before sending.');
      if(['/run','/resume','/background'].includes(req.url)&&input.provider&&session.model.provider!=='openrouter'&&
          (input.provider!=='local'||input.selected!==(session.model.id||'Auto')||input.endpoint&&input.endpoint!==session.model.endpoint))
        throw Error('Workspace model changed. Refresh before sending.');
      if(optimizer.active&&['/start-bench','/provider','/select','/tuning','/run','/resume','/background','/browser-start'].includes(req.url))throw Error('Pause model tuning first.');
      if(req.url==='/start-bench'){
        const studio=require('./bench-pack').lookup(library?.root,input.app);
        const browserApp=studio||require('../../bench/office/web/catalog').find(input.app)||
          require('../../ui/applets').catalog.some(a=>a.id===input.app&&a.target!=='docker');
        if(browserStart&&(!browserApp||['meeting-wasm','meeting-docker'].includes(input.app)||!types.extras.bash&&['bash','probes'].includes(input.shell)))throw Error('Choose a browser benchmark.');
        if(browserApp&&!types.extras.bench)throw Error(types.fullInstall);
        if(mode!=='sandbox'&&!browserApp||session.model.demo||process.env.CI||process.env.GITHUB_ACTIONS)throw Error('Requires an installed sandbox outside CI');
        if(changing||session.active)throw Error('Session busy');
        const site=studio?.target==='site'||browserApp?.journey||browserApp?.data;
        async function prepareRun(input){
          const recommended=input.profileId==='startup'?null:presets.recommend(input.model,input.provider||'local',input.endpoint,site?'site':undefined);
          const profile=input.profileId&&input.profileId!=='startup'?presets.find(input.profileId):recommended;
          if(input.profileId&&input.profileId!=='startup'&&!profile)throw Error('Unknown profile');
          const sampler=input.sampleId?presets.find(input.sampleId):null;
          if(input.sampleId&&sampler?.scope!=='sampling'||profile?.scope==='sampling')throw Error('Check benchmark profiles.');
          const combined=sampler?{samplingId:sampler.id,samplingVersion:sampler.version,...(profile||tuning.defaults(input.shell)),sampling:{...profile?.sampling,...sampler.sampling},name:[profile?.name,sampler.name].filter(Boolean).join(' + ')}:profile;
          const cloud=input.provider==='openrouter';
          if(cloud&&input.selected!==input.model)throw Error('Confirm the OpenRouter benchmark model.');
          if(!cloud&&!input.provider&&session.model.provider==='openrouter')throw Error('Choose a benchmark provider.');
          const client=cloud?router.client(input.model):localClient(input.endpoint);
          const editingMode=input.editingMode==='auto'?combined?.editingMode||(site&&!studio&&!cloud?presets.editing(input.model):'tools'):input.editingMode;
          if(cloud)await client.connect(new AbortController().signal,editingMode);
          return {client,options:{model:input.model,provider:input.provider,app:input.app,mode:input.mode,seconds:input.seconds,tokens:input.tokens,
            profileId:input.profileId,sampleId:input.sampleId,shell:input.shell,workflow:input.workflow,campaign:input.campaign,
            variant:input.variant,studio,editingMode,profile:combined}};
        }
        const jobs=require('./run-queue');
        const plan=input.plan?await jobs.prepare(input,prepareRun,router):null;
        const single=plan?null:await prepareRun(input);
        if(changing||session.active||bench.active||optimizer.active)throw Error('Workspace busy');
        if(plan)return json(202,jobs.schedule(bench,plan));
        return json(202,bench.start(single.client.endpoint,single.options,single.client));
      }
      if(changing)return json(409,{error:'Loading project'});
      if(req.url==='/cancel'){session.cancel();return json(200,{})}
      if(req.url==='/read'&&tools.project)return json(200,{content:tools.project.read(input.path)});
      if(req.url==='/projects')return library?json(200,{items:library.list().map(p=>({...p,archived:archived(p)})),root:library.root,folder:require('node:url').pathToFileURL(library.root+path.sep).href}):json(409,{error:'This preview has no project library. Start SpudCode with make web to save projects.'});
      if(session.detached&&!['/switch','/models','/provider','/router-models','/select'].includes(req.url))
        return json(409,{error:'Reopen the project from Jobs after the background task ends.'});
      if(session.active)return json(409,{error:'Task already running'});
      if(req.url==='/browser-start'&&library){
        if(session.runtime?.target==='wasm')throw Error('WAT projects are archived. View the source instead.');
        if(bench.active||changing||projectMode(session)!=='browser')throw Error('Choose an idle browser project.');
        return json(200,turns.start(session,input));
      }
      if(projectMode(session)==='browser'&&['/run','/check','/resume','/background'].includes(req.url))
        throw Error('Browser turns must run in the open tab.');
      if(req.url==='/background'&&(browserStart||session.runtime))throw Error('This template requires an open workspace.');
      if(req.url==='/save-recording'&&library){
        changing=true;
        try{return json(200,await records.save(library,session,input))}finally{changing=false}
      }
      if(req.url==='/temporary'&&library){
        if(session.saveError||!session.name||input.name!==session.name)throw Error('Check the open project before switching.');
        changing=true;
        try{
          const next=await require('./tools').toolbox({mode,shell:selectedShell});
          session=new Session({inspect:true,temporary:true,model:session.model,tools:next,fallback:session.fallback});
          tools=next;enterProject();
          return json(200,{});
        }finally{changing=false}
      }
      if(['/project-settings','/project-prompt','/project-spec'].includes(req.url)&&library){
        const saved=library.read(input.name);
        if(archived(saved))throw Error('Archived projects are read-only.');
        if(saved.name!==input.name||input.token!==saved.token)throw Error('Project changed. Reopen the project before editing settings.');
        const live=saved.name===session.name;
        if(req.url==='/project-spec'){
          if(saved.runtime?.task!=='custom')throw Error('Only custom function projects have editable examples.');
          const {target,shell}=saved.runtime;
          const spec={prompt:input.spec?.prompt,examples:input.spec?.examples};
          const runtime=types.runtime(target,'custom',spec,shell);
          const options={...saved.options,workflow:types.functionWorkflow(input.workflow)};
          const next=live?tools.withSpec(spec):null;
          records.update(library,session,saved,{runtime,options});
          if(next)session.tools=tools=next;
          return json(200,{});
        }
        const options=records.options(input.options);
        if(options.presetId&&presets.find(options.presetId)?.scope!=='harness')throw Error('Select an available harness preset.');
        if(saved.options?.workflow)options.workflow=saved.options.workflow;
        if(saved.options?.benchVersion)options.benchVersion=saved.options.benchVersion;
        if(req.url==='/project-prompt'){
          const source=live?tools:await types.prepare('workspace',saved,selectedShell);
          if(!live)source.project.replace(saved.files);
          const target=live?session:new Session({tools:source,model:session.model});
          return json(200,{guidance:source.guidance,preview:target.systemPrompt(options),live});
        }
        if(saved.runtime&&options.editOnly!==!!saved.options?.editOnly)throw Error('This runtime is fixed for the project.');
        const environment=saved.runtime||saved.template==='session'?saved.environment:options.editOnly?'edit':'docker';
        const config={...saved,environment,options};
        if(live&&projectMode(config)!==projectMode(saved)){
          changing=true;
          try{
            const next=await types.prepare(mode,config,selectedShell);
            if(session.saveError||session.diskToken()!==saved.token)throw Error('Project changed.');
            const updated=new Session({inspect:true,model:session.model,tools:next,fallback:session.fallback});
            library.attach(updated,saved.name,saved);
            updated.updateMetadata({options,environment});
            tools=next;session=updated;applyEffective();
          }finally{changing=false}
        }else {
          const changed=live&&(options.presetId!==session.options?.presetId||options.editingMode!==session.options?.editingMode);
          records.update(library,session,saved,{options,environment});
          if(changed)applyEffective();
        }
        return json(200,{});
      }
      if(req.url==='/import-thread'&&threads){
        if(session.name!==input.name||threads.active!==input.active)throw Error('Session changed. Refresh first.');
        session.importTranscript(input.data);
        return json(200,{});
      }
      if(req.url==='/thread'&&!threads&&session.temporary&&input.op==='new'){
        if(session.name||!session.tempId||input.tempId!==session.tempId)throw Error('Temporary session changed. Refresh first.');
        session.temporary.change({op:'new',title:input.title});
        session.tempId=require('node:crypto').randomUUID();
        session.history=[];
        session.pending=null;
        session.verification=null;
        tools.notes?.clear();
        return json(200,{});
      }
      if(req.url==='/thread'&&threads){
        if(input.tempId||input.active&&(session.name!==input.name||threads.active!==input.active))throw Error('Project or session changed. Refresh first.');
        session.changeThread(input);
        return json(200,{});
      }

      if(req.url==='/attach'&&library&&tools.project&&!session.name){
        if(input.tempId!==session.tempId)throw Error('Temporary session changed.');
        changing=true;
        try{
          const saved=library.read(input.name);
          if(archived(saved))throw Error('Archived projects are read-only.');
          if(saved.runtime)throw Error('Use Save to project in the session viewer to attach a separate candidate.');
          const next=await types.prepare(mode,saved,selectedShell);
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
          target.threads.current.artifact=session.temporary?.current?.artifact;
          if(Object.keys(original).every(k=>original[k]===files[k])){
            target.history=session.history;
            for(const [k,v] of tools.notes||[])next.notes?.set(k,v);
          }else target.emit('warning',{text:'Attached to a different file set. Previous messages are visible. Model context starts fresh.'});
          target.persist();
          if(target.saveError)throw Error(target.saveError);
          session=target;tools=next;enterProject();
          return json(200,{});
        }finally{changing=false}
      }
      if(req.url==='/switch'&&library&&tools.project){
        if(session.saveError||(!session.name&&hasWork))throw Error('Save the current work before switching.');
        if(input.temporary&&(input.open||session.name||!session.tempId||input.tempId!==session.tempId))
          throw Error('Choose a template from an empty temporary workspace.');
        changing=true;
        try{
          const saved=input.open?library.read(input.name):null;
          if(saved&&archived(saved))throw Error('Archived project. Open its project summary to review or convert it.');
          if(browserStart&&!saved&&!offered().some(t=>t.id===input.id))throw Error('Choose a browser project.');
          const config=saved||types.creation(input,mode);
          if(!saved&&input.siteBench&&config.runtime?.target==='site'){
            const b=require('./bench-pack').validate(input.siteBench);
            if(b.target!=='site')throw Error('Choose a website bench.');
            Object.assign(config.options,records.options({instructions:b.spec.prompt,browser:{...config.options.browser,checks:JSON.stringify(b.spec.examples)}}));
          }
          if(!saved&&input.benchVersion){
            const b=require('./bench-pack').handle({...input.benchVersion,action:'read'},library.root);
            if(config.runtime?.target!==b.target||JSON.stringify(b.spec)!==JSON.stringify(b.target==='site'?input.siteBench.spec:input.spec))
              throw Error('Published bench changed. Refresh before creating a project.');
            if(b.files)config.starter=b.files;
            config.options.benchVersion={id:b.id,revision:b.revision};
          }
          const next=await types.prepare(mode,config,selectedShell);
          if(!saved&&config.starter)next.project.replace(config.starter);
          const nextSession=new Session({inspect:true,model:session.model,tools:next,fallback:session.fallback,temporary:true,
            strategy:saved?undefined:config.options?.workflow});
          nextSession.environment=config.environment;
          nextSession.options=config.options||{};
          if(input.temporary)nextSession.runtime=config.runtime;
          else library.attach(nextSession,input.name,saved);
          if(input.open&&input.thread!=null&&input.thread!==nextSession.threads.active)
            nextSession.changeThread({op:'open',id:input.thread});
          tools=next;session=nextSession;enterProject();
          return json(200,{});
        }finally{changing=false}
      }
      if(req.url==='/name'&&library&&!session.name){
        if(input.tempId&&input.tempId!==session.tempId)throw Error('Temporary session changed.');
        library.attach(session,input.name);
        return json(200,{});
      }
      if(req.url==='/template'){
        if(session.name||!tools.project||hasWork||tools.contract)
          return json(409,{error:'Choose a template in a new, empty workspace.'});
        changing=true;
        try{
          const next=await require('./tools').toolbox({mode,shell:selectedShell,template:catalog.get(input.id).id});
          const created=new Session({inspect:true,model:session.model,tools:next,fallback:session.fallback,temporary:true});
          if(library)library.attach(created,input.name);
          session=created;enterProject();
          tools=next;
          return json(200,{});
        }finally{changing=false}
      }
      if(req.url==='/snapshot'&&tools.project)return json(200,{files:tools.project.snapshot(),template:session.runtime?types.templateId(session.runtime):tools.contract?.id,...session.runtime,stack:tools.stack,name:session.name,version:require('./revisions').digest(tools.project.snapshot())});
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
      if(req.url==='/tuning'){
        if(bench.active||session.model.demo||input.model!==(session.model.id||'Auto'))throw Error('Refresh the model selection first.');
        await refreshTools();
        if(input.scope){
          if(!['sampling','harness'].includes(input.scope))throw Error('Unknown profile type.');
          const sampling=input.scope==='sampling';
          if(input.id&&presets.find(input.id)?.scope!==input.scope)throw Error('Choose a matching profile.');
          if(input.action==='save'&&input.profile?.scope!==input.scope)throw Error('Profile type mismatch.');
          const id=input.action==='use'?input.id:presets.change(input.action,input,session.model.id,session.model.provider,session.model.endpoint);
          const active=sampling?sample:current;
          if(input.action==='exact')chooseProfile();
          if(['save','use','restore'].includes(input.action)||input.action==='prefer'&&id||input.action==='delete'&&active?.id===id){
            const next=presets.find(id);
            if(sampling){sample=next||null;applyEffective()}else applyProfile(next);
          }
          return json(200,tuningState());
        }
        if(input.profile?.scope||input.id&&presets.find(input.id)?.scope)throw Error('Specify a matching profile type.');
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
        if(input.name!==session.name||session.runtime||projectMode(session)!=='sandbox'||bench.active)throw Error('Choose an idle sandbox workspace');
        require('./shells').select(input.shell,tools.stack);
        await refreshTools();
        tools.setShell?.(input.shell);
        selectedShell=input.shell;
        if(threads?.current.parent){threads.current.commandMenu=input.shell;session.persist()}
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
        if(threads)session.persist();
        return json(200,{available:session.availableTools.map(t=>t.function.name)});
      }
      if(req.url==='/guidance'&&tools.guidance){
        if(typeof input.enabled!=='boolean'||session.name!==input.name)throw Error('Refresh project');
        if(threads)session.updateMetadata({options:{...session.options,teach:input.enabled}});
        tools.teach=input.enabled;
        return json(200,{});
      }
      if(req.url==='/router-models')return json(200,{ids:await router.models(new AbortController().signal)});
      if(req.url==='/provider'){
        if(session.model.demo||bench.active)throw Error('Provider is busy or locked');
        const cloud=input.provider==='openrouter';
        const client=cloud?router.client(input.id):localClient(input.endpoint);
        const previous=session.model,owner=session,thread=threads?.current;
        const ids=await client.models(new AbortController().signal,input.discovery==='text'?'whole-files':session.unguided||tools.modular?'tools':session.options?.editingMode||presets.recommend(input.id,client.provider,client.endpoint,session.runtime?.target)?.editingMode);
        if(session.model!==previous||session.active||changing||bench.active||optimizer.active)throw Error('Session changed');
        if(owner!==session||thread!==session.threads?.current||input.tempId&&input.tempId!==session.tempId||input.active&&(threads?.active!==input.active||session.name!==input.name))throw Error('Session changed.');
        if((cloud||input.id)&&!ids.includes(cloud?client.id:input.id))throw Error('Choose an available model.');
        if(!cloud&&input.remember===true&&!input.active&&!input.tempId)require('./discovery').remember(client.endpoint,input.id);
        remember(previous);
        if(!cloud&&!input.active&&!input.tempId)localEndpoint=client.endpoint;
        if(cloud&&input.graniteTps!=null)router.graniteTps=require('./projection').rate(input.graniteTps);
        await refreshTools();
        if(!cloud)client.id=input.id||(ids.length===1?ids[0]:undefined);
        if(thread&&input.active){
          thread.connection=input.reset?undefined:{provider:cloud?'openrouter':'local',endpoint:cloud?undefined:client.endpoint,id:client.id};
          session.persist();
        }
        remember(client);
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
        session.model.id=input.id;remember(session.model);
        chooseProfile();
        return json(200,{});
      }
      if(req.url==='/run'||req.url==='/resume'||req.url==='/background'){
        if(bench.active)throw Error('Benchmark busy');
        if((input.tempId&&(session.name||input.tempId!==session.tempId))||(input.active&&(threads?.active!==input.active||session.name!==input.name)))throw Error('Session changed. Refresh first.');
        if(!session.model.id&&(Object.keys(presets.rules).length||session.model.provider==='openrouter')){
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
        const loop=require('./session').validateLoop(input.loop,session.strategy,session.canLoop&&!resume);
        if(req.url==='/background'){
          if(!jobs||!threads||input.name!==session.name||input.active!==threads.active)throw Error('Choose a saved session.');
          changing=true;
          try{return json(202,await jobs.start(session,projectMode(session),task,loop))}finally{changing=false}
        }
        if(resume&&session.fallback){
          await fallback.connect(new AbortController().signal);
          if(session.active||task!==session.pending)throw Error('Session changed');
          session.model=fallback;chooseProfile();
        }
        session.run(task,loop).catch(e=>session.emit('error',{text:clean(e.message)}));
        return json(202,{});
      }
      return json(404,{error:'Unknown request'});
    }catch(e){return json(400,{error:clean(e.message)})}
  }
  return {handle,close(){router.close?.();installer.close();artifacts.close();optimizer.pause();bench.cancel();session.cancel()},
    idle:()=>!changing&&!optimizer.active&&!bench.active&&!session.active,
    snapshot:()=>({session,router,installer,artifacts,localEndpoint,selectedShell,startup,current,sample,remembered})};
}

async function listen(options){
  const {port=0,launch}=options;
  const auth={};
  const app=workspace(options,auth);
  const server=http.createServer(app.handle);
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  auth.origin='http://127.0.0.1:'+server.address().port;
  auth.browser=access(auth.origin,launch);
  return {url:auth.browser.issue(),issue:auth.browser.issue,close(){app.close();server.close();server.closeAllConnections()}};
}
module.exports={listen,workspace};
