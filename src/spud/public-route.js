'use strict';
// Compare only complete public verdicts for a single task. Never compare grades.
function better(a,b){
  return !!a&&!!b&&a.length===b.length&&a.some((x,i)=>x&&!b[i])&&b.every((x,i)=>!x||a[i]);
}
function verdict(result){
  const list=result.checks;
  if(!Array.isArray(list)||!list.length||result.partial||list.some(c=>typeof c.passed!=='boolean'||c.skipped))return;
  return list.map(c=>c.passed);
}
const same=(a,b)=>Object.keys(a).every(k=>a[k]===b[k]);
class PublicRoute{
  constructor(session){
    this.session=session;
    this.tools=session.tools;
    this.history=[];
    this.causes=new Map();
  }
  log(action){
    this.session.emit('public_route',{action});
  }
  async check(signal){
    const files=this.tools.project.snapshot();
    const result=await this.tools.evaluatePublic(files,signal,{retry:this.retry});
    signal.throwIfAborted();
    const checks=result.checks;
    if(!checks)return result;
    this.retry=checks.find(c=>!c.passed)?.name;
    if(result.partial)this.log('short-check');
    if(verdict(result)&&!this.history.some(h=>same(files,h.files))){
      this.history.push({files,bits:verdict(result)});
      if(this.history.length>18)this.history.shift();
    }
    const cause=result.cause;
    if(!result.ok&&cause){
      const old=this.causes.get(cause);
      if(old&&!old.used&&!same(old.files,files)&&result.observation){
        old.used=true;
        this.log('inspect');
        result.text=result.observation.slice(0,result.text.length);
      }else if(!old&&this.causes.size<24)this.causes.set(cause,{files});
    }
    return result;
  }
  async select(signal){
    if(!this.history.length)return;
    const {project,evaluatePublic}=this.tools,now=project.snapshot();
    if(!this.history.some(h=>!same(now,h.files)))return;
    const last=await evaluatePublic(now,signal,{audit:true});
    const current=verdict(last);
    if(!current||last.ok)return;
    const options=this.history.filter(h=>better(h.bits,current)&&!same(now,h.files));
    const best=options.find(h=>options.every(other=>better(h.bits,other.bits)||h.bits.join()===other.bits.join()));
    if(!best)return;
    signal.throwIfAborted();
    const again=await evaluatePublic(best.files,signal,{audit:true});
    signal.throwIfAborted();
    if(!better(verdict(again),current)||!same(now,project.snapshot()))return;
    project.replace(best.files);
    this.session.verification=null;
    this.session.emit('restore',{...this.session.delta(now),gate:'partial',text:'Restored a revision that passes more public checks without losing any current passes.'});
    this.log('restore');
  }
  async candidate(files,signal){
    const {project,evaluatePublic}=this.tools,now=project.snapshot();
    this.diagnostic=undefined;
    const prior=await evaluatePublic(now,signal,{audit:true});
    if(!verdict(prior)||prior.ok)return false;
    signal.throwIfAborted();
    const trial=await evaluatePublic(files,signal,{audit:true});
    signal.throwIfAborted();
    this.log('stage');
    if(better(verdict(trial),verdict(prior))&&same(now,project.snapshot())){
      this.log('promote');
      return true;
    }
    this.diagnostic=trial.text;
    return false;
  }
}
module.exports={PublicRoute,better,verdict};
