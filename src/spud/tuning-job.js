'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const search=require('./search'),{target}=require('./tuning');
const {account}=require('../../bench/provider');
class TuningJob{
  constructor(bench,router){
    this.bench=bench;
    this.router=router;
  }
  file(key){
    return path.join(this.bench.root,'tuning',createHash('sha256').update(key).digest('hex')+'.json');
  }
  save(){
    const file=this.file(this.job.key),tmp=file+'.tmp';
    fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
    fs.writeFileSync(tmp,JSON.stringify(this.job),{mode:0o600});
    fs.renameSync(tmp,file);
  }
  load(model){
    const key=target(model.id,model.provider,model.endpoint);
    if(this.active&&this.job.key!==key)throw Error('Another model is tuning.');
    if(this.job?.key!==key){
      const file=this.file(key);
      this.job=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
      if(this.job?.state==='running'){
        this.job.state='paused';
        this.job.spent+=this.job.reserved||0;
        this.job.reserved=0;
        this.job.message='Interrupted. Outstanding requests count at their reserved price.';
      }
    }
    return this.job;
  }
  status(model){
    const j=this.load(model);
    if(!j)return null;
    return {...j,ranking:search.rank(j,'search'),validation:search.rank(j,'validation')};
  }
  pause(){this.active?.abort()}
  start(model,input){
    const cloud=model.provider==='openrouter';
    search.authorize(input,cloud);
    if(this.active||this.bench.active)throw Error('Benchmark busy.');
    const old=this.load(model);
    const {minutes,usd,goal,count}=input;
    if(input.resume&&(!old||old.id!==input.resume||old.state!=='paused'||old.count!==count||old.goal!==goal))
      throw Error('Select the paused search and its original objective.');
    const now=Date.now();
    this.job=input.resume?old:{schemaVersion:1,key:target(model.id,model.provider,model.endpoint),
      id:randomUUID(),model:model.id,goal,count,rows:[],spent:0,cells:[],approvals:[]};
    const j=this.job;
    Object.assign(j,{until:now+minutes*60000,limit:j.spent+usd,state:'running',message:'',block:''});
    j.approvals.push({at:now,minutes,usd});
    this.save();
    const controller=this.active=new AbortController();
    const timer=setTimeout(()=>controller.abort(),minutes*60000);
    this.done=this.run(model,cloud,controller.signal).catch(e=>{
      j.state='paused';
      j.message=j.block||(controller.signal.aborted?'Paused. Approve new limits to continue.':e.message);
    }).finally(()=>{
      clearTimeout(timer);
      this.active=null;
      try{this.save()}catch{j.state='paused';j.message='Cannot save tuning progress. Check disk space.'}
    });
    return this.status(model);
  }
  async run(model,cloud,signal){
    const j=this.job;
    let price;
    if(cloud){
      await this.router.models(signal,'whole-files');
      const entry=this.router.catalog.get(model.id);
      price=search.pricing(entry);
      j.tools??=!!entry.supported_parameters?.includes('tools');
    }else j.tools=true;
    if(!j.cells.length)j.cells=search.seeds(j.tools);
    const cancel=()=>this.bench.cancel();
    signal.addEventListener('abort',cancel);
    try{
      for(let task;(task=search.next(j));){
        signal.throwIfAborted();
        if(j.until-Date.now()<1000)throw Error('Time budget reached.');
        if(price&&j.spent+price.reserve>j.limit)throw Error('Budget too small to reserve $'+price.reserve.toFixed(6)+' for another call.');
        const {app,i}=task,profile=search.profile(j.cells[i],i);
        Object.assign(profile,{id:j.id+'/'+i,version:1,origin:'search'});
        const client=cloud?this.router.client(model.id,price.limits):model;
        const {id}=this.bench.start(model.endpoint,{app,model:model.id,profile,
          editingMode:profile.editingMode,mode:'template',seconds:180,campaign:'Tune '+j.id},
          client,c=>search.guard(c,j,price,signal,()=>this.save()));
        j.current={...task,id};
        try{this.save()}catch(e){this.bench.cancel();await this.bench.done;throw e}
        await this.bench.done;
        signal.throwIfAborted();
        if(j.block)throw Error(j.block);
        const r=account(this.bench.current);
        if(r.status!=='finished')throw Error('Benchmark stopped. Check the recording before resuming.');
        const valid=!r.providerError&&!r.noResponse&&r.stopReason!=='error';
        j.rows.push({...task,id,valid,score:valid?r.score??0:null,seconds:Math.round(r.elapsedMs/1000)});
        delete j.current;
        this.save();
        if(!valid&&j.rows.slice(-2).length===2&&j.rows.slice(-2).every(x=>!x.valid))
          throw Error('Two requests failed. Check the model connection before continuing.');
      }
      const validation=search.rank(j,'validation');
      j.state='finished';
      if(validation.length===2&&validation[0].i!==0){
        j.winner=validation[0].i;
        j.message='Candidate '+(j.winner+1)+' beat the baseline on the selected objective.';
      }else j.message=validation.length===2?'Keep the baseline. No verified improvement.':'Too few valid results to recommend a change.';
    }finally{
      delete j.current;
      signal.removeEventListener('abort',cancel);
    }
  }
}
module.exports={TuningJob};

