'use strict';
const fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {spawn}=require('node:child_process');
const {Library}=require('./library');
const pending=j=>['starting','running'].includes(j.status);
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function write(file,data){
  const tmp=file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(data),{mode:0o600,flag:'wx',flush:true});
  // Concurrent Windows readers can briefly prevent replacing a status file.
  // Keep the flushed temporary file intact and retry only sharing failures.
  for(let i=0;;i++){
    try{fs.renameSync(tmp,file);return}
    catch(e){
      if(i>=5||!['EPERM','EACCES','EBUSY'].includes(e.code)){
        fs.rmSync(tmp,{force:true});throw e;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10*2**i);
    }
  }
}
function alive(pid){
  if(!Number.isSafeInteger(pid)||pid<1)return false;
  try{process.kill(pid,0);return true}catch(e){return e.code!=='ESRCH'}
}
class Jobs{
  constructor(library){
    this.library=library;
    this.root=path.join(library.root,'.jobs');
  }
  file(id,ext='.json'){
    if(typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id))throw Error('Invalid job');
    return path.join(this.root,id+ext);
  }
  lease(name){return this.library.file(name)+'.job'}
  owner(name){
    try{return fs.readFileSync(this.lease(name),'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
  }
  release(job){
    // A second process may observe completion before the worker exits.
    // A busy lock is fine here. The next status check will finish cleanup.
    const lock=this.library.file(job.name)+'.lock';
    let fd;
    try{fd=fs.openSync(lock,'wx',0o600)}catch(e){if(e.code==='EEXIST')return;throw e}
    try{
      if(this.owner(job.name)===job.id)fs.unlinkSync(this.lease(job.name));
    }finally{fs.closeSync(fd);fs.unlinkSync(lock)}
  }
  active(name){
    const id=this.owner(name);
    if(!id)return;
    const job=this.get(id);
    if(pending(job))return id;
    this.release(job);
  }
  get(id){
    const job=read(this.file(id));
    if(pending(job)&&((job.pid&&!alive(job.pid))||(!job.pid&&Date.now()-job.started>60000))){
      // The worker may have committed its final status and exited between
      // the first read and the liveness check. Never replace that outcome.
      const latest=read(this.file(id));
      if(!pending(latest)||latest.pid!==job.pid)return latest;
      job.status='interrupted';job.finished=Date.now();
      write(this.file(id),job);
      this.release(job);
      fs.rmSync(this.file(id,'.input'),{force:true});
    }
    return job;
  }
  list(){
    if(!fs.existsSync(this.root))return [];
    return fs.readdirSync(this.root).filter(f=>/^[0-9a-f-]{36}\.json$/.test(f))
      .map(f=>this.get(f.slice(0,-5))).sort((a,b)=>b.started-a.started);
  }
  cancel(id){
    if(pending(this.get(id)))fs.writeFileSync(this.file(id,'.cancel'),'',{mode:0o600});
  }
  async start(session,mode,task,loop){
    if(!session.name||!session.threads||session.active||session.saveError||session.model.demo)
      throw Error('Open an idle, saved project first.');
    if(!['workspace','sandbox'].includes(mode))throw Error('Choose workspace or sandbox mode.');
    if(typeof task!=='string'||!task.trim()||Buffer.byteLength(task)>32768)throw Error('Expected a task up to 32 KiB');
    if(this.active(session.name))throw Error('A background job owns this project.');
    const model=session.model;
    if(!model.endpoint)throw Error('Select a model provider first.');
    const id=randomUUID(),name=session.name;
    fs.mkdirSync(this.root,{recursive:true,mode:0o700});
    const job={schemaVersion:2,id,name,thread:session.threads.active,mode,model:model.id||'Auto',provider:model.provider||'local',
      strategy:session.strategy,started:Date.now(),status:'starting'};
    // Serialize lease creation with the same short lock used for every snapshot.
    const lock=this.library.file(name)+'.lock';
    const fd=fs.openSync(lock,'wx',0o600);
    try{
      if(this.owner(name))throw Error('Project reserved by a background job.');
      if(this.library.read(name).token!==session.diskToken())throw Error('Reopen the latest project before starting.');
      write(this.file(id),job);
      fs.writeFileSync(this.lease(name),id,{mode:0o600,flag:'wx'});
    }finally{fs.closeSync(fd);fs.unlinkSync(lock)}
    try{
      const input={task,loop,endpoint:model.endpoint,model:model.id,graniteTps:model.graniteTps,
        tuning:session.tuning,shell:session.tools.shell,adaptive:session.adaptive,teach:session.tools.teach,token:session.diskToken(),
        fallback:session.fallback&&{id:session.fallback.id,endpoint:session.fallback.endpoint}};
      fs.writeFileSync(this.file(id,'.input'),JSON.stringify(input),{mode:0o600,flag:'wx'});
      const child=spawn(process.execPath,[__filename,path.resolve(this.library.root),id],
        {detached:true,windowsHide:true,stdio:'ignore'});
      await new Promise((resolve,reject)=>{child.once('error',reject);child.once('spawn',resolve)});
      child.unref();
      session.detached=id;
      return job;
    }catch(e){
      job.status='launch failed';job.finished=Date.now();write(this.file(id),job);
      this.release(job);fs.rmSync(this.file(id,'.input'),{force:true});throw e;
    }
  }
}

async function work(root,id){
  const library=new Library(root),jobs=new Jobs(library);
  const job=jobs.get(id);
  if(job.status!=='starting'||jobs.active(job.name)!==id)return;
  job.status='running';job.pid=process.pid;
  write(jobs.file(id),job);
  let timer,session;
  const stop=()=>fs.existsSync(jobs.file(id,'.cancel'));
  try{
    const input=read(jobs.file(id,'.input'));
    fs.unlinkSync(jobs.file(id,'.input'));
    const prior=library.read(job.name);
    if(prior.token!==input.token||prior.threads.active!==job.thread)throw Error('Project or session changed');
    const {LocalModel}=require('./model');
    const router=new (require('./router').Router)();
    if(input.graniteTps)router.graniteTps=input.graniteTps;
    const model=job.provider==='openrouter'?router.client(input.model):new LocalModel(input.endpoint,input.model);
    const fallback=input.fallback?new LocalModel(input.fallback.endpoint,input.fallback.id):null;
    const tools=await require('./tools').toolbox({mode:job.mode,shell:input.shell,stack:prior.stack,template:prior.template});
    tools.teach=input.teach;
    session=new (require('./session').Session)({model,fallback,tools,inspect:true,tuning:input.tuning,adaptive:input.adaptive,strategy:job.strategy,
      sink:e=>{
        if(['input','usage','tool'].includes(e.kind)){
          session.persist();
          if(session.saveError)session.cancel();
        }
      }});
    session.jobId=id;
    library.attach(session,job.name,prior);
    if(stop()){job.status='cancelled';return}
    timer=setInterval(()=>{if(stop())session.cancel()},300);
    const result=await session.run(input.task,input.loop);
    if(session.saveError)throw Error(session.saveError);
    job.reason=result.reason;job.calls=result.calls;
    job.status=['answered','verified'].includes(result.reason)?'finished':result.reason==='cancelled'?'cancelled':'stopped';
    const last=session.threads.current.events.at(-1);
    job.granite=last?.granite;
  }catch(e){
    job.status='error';job.error=require('./events').clean(e.message).slice(0,400);
  }finally{
    clearInterval(timer);
    job.finished=Date.now();
    write(jobs.file(id),job);
    jobs.release(job);
    fs.rmSync(jobs.file(id,'.cancel'),{force:true});
    fs.rmSync(jobs.file(id,'.input'),{force:true});
  }
}
if(require.main===module)work(...process.argv.slice(2)).catch(()=>{process.exitCode=1});
module.exports={Jobs};
