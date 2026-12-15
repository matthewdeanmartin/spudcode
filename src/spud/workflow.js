'use strict';
const {digest}=require('./revisions');
const {clean}=require('./events');
const {assertion}=require('../managed/feedback');

function testReport(stack,r){
  const raw=(r.stdout||'')+'\n'+(r.stderr||'');
  if(r.status!==0||r.error){
    const info=assertion(stack,r);
    return {ok:false,exit:r.status,text:clean((r.error||'Exit '+r.status)+' '+JSON.stringify(info)+'\n'+raw.slice(-950))};
  }
  const evidence={
    javascript:/^# pass [1-9]\d*/m,python:/\b[1-9]\d* passed\b/,
    ruby:/[1-9]\d* runs?, [1-9]\d* assertions?/,bash:/^ok \d+ (?!.*# skip)/mi,
    powershell:/Tests Passed:\s*[1-9]|^passed [1-9]/mi
  };
  if(!evidence[stack]?.test(raw))return {ok:false,text:'No passing tests detected. Check discovery and assertions.'};
  return {ok:true,exit:0,text:clean(raw.trim().slice(-650))};
}
const routes={
  scope:['work','deliver'],work:['inspect','edit','probe','verify','handoff','deliver'],
  inspect:['work'],edit:['work'],probe:['work'],verify:['recover','work','deliver'],
  recover:['work','deliver'],handoff:['work'],deliver:[]
};
class Workflow{
  constructor(session,contract){
    this.session=session;
    this.contract=contract;
    this.state='scope';
    this.retries=0;
    this.move('work','Scope · '+contract.required.join(', '));
  }
  move(next,text){
    if(!routes[this.state].includes(next))throw Error('Invalid transition '+this.state+' → '+next);
    this.state=next;
    if(text)this.session.emit('stage',{stage:next,text:clean(text)});
  }
  action(name,result){

    this.move(result.changed?'edit':['run','bash','run_tests'].includes(name)?'probe':'inspect');
    this.move('work');
  }
  shouldCheck(name,result){
    if(name==='run_tests')return result.ok;
    if(this.firstComplete||!result.changed)return false;
    const files=this.session.tools.project.snapshot();
    if(!this.contract.required.every(n=>files[n]?.trim()))return false;
    this.firstComplete=true;
    return true;
  }
  async check(signal,finish=false){
    this.move('verify','Checking current files');
    const {tools,revisions}=this.session;
    const files=tools.project.snapshot(),hash=digest(files);
    const missing=this.contract.required.filter(n=>!files[n]?.trim());
    let result;
    try{
      result=missing.length?{ok:false,text:'Missing required files: '+missing.join(', ')}:
        await this.contract.check(files,tools.worker.execute,signal);
      signal.throwIfAborted();
      if(hash!==digest(tools.project.snapshot()))result={ok:false,text:'Files changed. Run checks again.'};
    }catch(e){
      signal.throwIfAborted();
      result={ok:false,text:'Check unavailable: '+e.message};
    }
    const record={ok:!!result.ok,hash,text:clean(result.text).slice(0,1400)};
    this.session.verification=record;
    if(record.ok){
      this.best=revisions.capture('Verified',true);
      this.move(finish?'deliver':'work','Checks passed · '+record.text);
    }else{
      this.move('recover','Checks failed · '+record.text);
      const retry=finish&&this.retries++<2&&this.lastFailure!==hash;
      if(finish)this.lastFailure=hash;
      this.move(!finish||retry?'work':'deliver');
      record.retry=retry;
    }
    return record;
  }
  finish(reason){
    const s=this.session;
    if(this.best&&digest(s.tools.project.snapshot())!==this.best.hash&&reason!=='cancelled'){
      s.revisions.capture('Latest attempt');
      s.tools.project.replace(this.best.files);
      s.verification={ok:true,hash:this.best.hash,text:'Reselected checked snapshot'};
      s.history=[];
      s.pending=null;
      s.emit('restore',{text:'Selected the last checked revision. Latest attempt retained in history.'});
    }
    if(this.state!=='deliver'){
      if(!routes[this.state].includes('deliver'))this.move('work');
      this.move('deliver');
    }
    s.emit('stage',{stage:'deliver',text:s.verification?.ok?'Public checks passed':'Partial · no current passing checks'});
  }
}
module.exports={Workflow,testReport,routes};
