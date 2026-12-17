'use strict';
const {compact}=require('./guidance');
const tap=require('./tap');
const {digest}=require('./revisions');
const {clean}=require('./events');
const {assertion}=require('../managed/feedback');

function testReport(stack,r){
  if(r.error||r.signal)return {ok:false,unavailable:true,exit:r.status,text:'Test worker unavailable · '+(r.error||r.signal)};
  const raw=(r.stdout||'')+'\n'+(r.stderr||'');
  const failure=stack==='javascript'&&tap.failure(raw);
  if(failure?.setup)return {ok:false,setup:true,exit:r.status,text:clean(tap.relative('Test setup failed. Check test imports and hooks. '+failure.text))};
  if(r.status!==0||r.error||failure){
    const info=assertion(stack,r);
    return {ok:false,exit:r.status,text:clean(tap.relative((r.error||'Exit '+r.status)+' '+(failure?failure.text+' ':'')+JSON.stringify(info)+'\n'+raw.slice(-850)))};
  }
  const evidence={
    javascript:/^# pass [1-9]\d*/m,python:/\b[1-9]\d* passed\b/,
    ruby:/[1-9]\d* runs?, [1-9]\d* assertions?/,bash:/^ok \d+ (?!.*# skip)/mi,
    powershell:/Tests Passed:\s*[1-9]|^passed [1-9]/mi
  };
  // Node can count a file with no registered test as a passing subtest.
  const onlyFiles=stack==='javascript'&&/^# Subtest: /m.test(raw)&&
    raw.split('\n').filter(l=>l.startsWith('# Subtest: ')).every(l=>/\.[cm]?js$/.test(l.trim()));
  if(onlyFiles||!evidence[stack]?.test(raw))return {ok:false,text:'No passing tests detected. Check discovery and assertions.'};
  return {ok:true,exit:0,text:clean(raw.trim().slice(-650))};
}
const routes={
  scope:['work','deliver'],work:['inspect','edit','probe','verify','handoff','deliver'],
  inspect:['work'],edit:['work'],probe:['work'],verify:['recover','work','deliver'],
  recover:['layout','syntax','tests','work','deliver'],layout:['work','deliver'],syntax:['work','deliver'],tests:['work','deliver'],handoff:['work'],deliver:[]
};
class Workflow{
  constructor(session,contract){
    this.session=session;
    this.failures=new (require('./recovery').FailureTracker)();
    this.contract=contract;
    this.state='scope';
    this.retries=0;this.edits=0;this.testEdits=0;this.interval=session.tuning?.every??0;
    this.move('work','Scope · '+contract.required.join(', '));
  }
  move(next,text){
    if(!routes[this.state].includes(next))throw Error('Invalid transition '+this.state+' → '+next);
    if(this.session.inspect)this.session.emit('transition',{from:this.state,to:next});
    this.state=next;
    if(text)this.session.emit('stage',{stage:next,text:clean(text)});
  }
  action(name,result){
    if(name==='run_gate'&&result.gate==='examples'){
      this.probeMessage=result.text;
      this.probePassed=result.ok;
      this.testEdits=0;
      this.probeReminded=false;
    }
    this.move(result.changed?'edit':['run','bash','powershell','python_c','node_e','run_tests','run_gate'].includes(name)?'probe':'inspect');
    this.move('work');
  }
  // Replacing an entire starter in one reply can temporarily break imports.
  // Check the complete set, while keeping validation on every individual write.
  starterBatch(calls){
    const paths=[...new Set(this.contract.required)];
    if(this.testFirst||this.firstComplete||paths.length<2||calls.length<paths.length)return 0;
    const pending=new Set(paths);
    for(const call of calls.slice(0,paths.length)){
      if(!call?.args||!pending.delete(call.args.path)||typeof call.args.content!=='string')return 0;
    }
    return paths.length;
  }
  async closeLoop(signal){
    if(this.state==='work'&&!this.session.verification&&!signal.aborted){
      await this.check(signal,true);
    }
  }
  async probeTests(signal){
    if(!this.interval||this.testEdits<2||this.session.verification?.ok)return;
    const {tools}=this.session;
    if(this.probeMessage&&this.contract.independentExamples){
      if(this.probeReminded||this.probePassed)return;
      this.probeReminded=true;
      return 'Only tests changed. The public example still fails on the same implementation. Use run_gate with gate="examples".';
    }
    const probe=this.contract.probe||tools.contract?.probe;
    if(!probe)return;
    this.move('probe','Repeated test edits · checking the implementation independently');
    let result;
    try{result=await probe.call(this.contract,tools.project.snapshot(),tools.worker.execute,signal)}
    catch(e){signal.throwIfAborted();result={ok:false,text:e.message}}
    this.move('work');
    this.probePassed=result.ok;
    this.session.emit('check',{gate:this.contract.probe?'examples':'probe',independent:true,ok:result.ok,text:clean(result.text).slice(0,1400)});
    const text=result.ok?'Implementation probe passed. Isolate the failing test setup or assertion.':
      'Implementation probe failed. Check the entry point and interface before changing more tests. '+
      (result.text?.includes('Public output (- expected')?result.text.slice(0,1100):compact(result.text));
    if(this.probeMessage===text)return;
    this.probeMessage=text;
    this.session.emit('recommendation',{text});
    return text;
  }
  testPath(target){
    return target===this.session.tools.contract?.test||/^(tests?|spec)\//.test(target);
  }
  keepsExamples(target){
    return !!this.contract.independentExamples&&this.testPath(target);
  }
  shouldCheck(name,result,target='',last=true,remainingWrites=-1){
    this.periodic=false;
    if(this.testFirst)return name==='run_tests';
    if(name==='run_tests')return !!this.session.tools.contract||result.ok;
    if(!result.changed&&!(remainingWrites===0&&result.ok&&this.edits))return false;
    this.edits++;
    if(this.testPath(target))this.testEdits++;
    else{this.testEdits=0;this.probeMessage=null;this.probeReminded=false}
    if(remainingWrites>0)return false;
    if(this.firstComplete){
      if(!last||!this.interval||this.edits<this.interval)return false;
      this.periodic=true;
    }
    const files=this.session.tools.project.snapshot();
    if(!this.contract.required.every(n=>files[n]?.trim()))return false;
    this.firstComplete=true;
    return true;
  }
  async check(signal,finish=false,existing,missedInvocation=false){
    this.edits=0;
    if(finish)this.periodic=false;
    const started=performance.now();
    this.move('verify',this.periodic&&!finish?'Edit interval · checking current files':'Checking current files');
    const {tools,revisions}=this.session;
    const files=tools.project.snapshot(),hash=digest(files);
    const blocked=this.testFirst&&!this.testFirst.ready(files);
    const missing=blocked?[]:this.contract.required.filter(n=>!files[n]?.trim());
    let result;
    try{
      result=blocked?{ok:false,gate:'tdd',text:this.testFirst.hint}:missing.length?{ok:false,text:'Missing required files: '+missing.join(', ')}:
        existing??await this.contract.check(files,tools.worker.execute,signal);
      if(this.testFirst&&result.gate==='smoke')result={ok:false,gate:'tdd',text:'Starter checks alone cannot confirm green.'};
      signal.throwIfAborted();
      if(hash!==digest(tools.project.snapshot()))result={ok:false,text:'Files changed. Run checks again.'};
    }catch(e){
      signal.throwIfAborted();
      result={ok:false,text:'Check unavailable: '+e.message};
    }
    const record={ok:!!result.ok,gate:missing.length?'layout':result.gate,hash,text:clean(result.text).slice(0,1400)};
    if(this.interval&&performance.now()-started>4000)this.interval=Math.max(this.interval,6);
    this.session.verification=record;
    if(this.session.inspect)this.session.emit('check',{ok:record.ok,gate:record.gate,text:record.text,version:/^[a-f0-9]{64}$/.test(hash)?hash.slice(0,12):undefined,final:finish});
    if(record.ok){
      this.failures.key=null;
      this.testFirst?.passed(files);
      const smoke=record.gate==='smoke';
      const snapshot=revisions.capture(smoke?'Starter checks only':'Verified',!smoke);
      if(!smoke)this.best={...snapshot,gate:record.gate};
      this.move(finish?'deliver':'work',(record.gate==='smoke'?'Starter checks only · ':'Checks passed · ')+record.text);
    }else{
      record.diagnostic=record.text;
      const advice=this.failures.hint(record.gate,record.text,hash);
      if(advice){
        this.session.emit('recommendation',{text:advice});
        record.text=advice+record.text;
      }
      this.move('recover','Checks failed · '+record.text);
      const next={
        layout:'Inspect available files and restore missing paths.',
        syntax:'Inspect the build error, then use the syntax gate before rerunning tests.',
        tests:result.setup?'Repair the test setup before investigating behavior.':'Compare the failing assertion with the intended behavior. Check the implementation and the test.'
      };
      if(this.contract.probe&&['syntax','tests'].includes(record.gate)&&!this.testFirst&&
        this.session.tuning?.hints&&this.session.tools.schemas?.some(t=>t.function.name==='run_gate')&&
        !this.suggestedExamples&&result.gate!=='examples'){
        next[record.gate]+=' Use run_gate with gate="examples" to check the implementation independently.';
        this.suggestedExamples=true;
      }
      if(Object.hasOwn(next,record.gate)){
        this.move(record.gate,next[record.gate]);
        record.text=next[record.gate]+' '+record.text;
      }
      const retry=finish&&this.retries++<2&&(this.lastFailure!==hash||
        (missedInvocation&&record.gate==='scaffold'));
      if(finish)this.lastFailure=hash;
      this.move(!finish||retry?'work':'deliver');
      record.retry=retry;
    }
    return record;
  }
  finish(reason){
    const s=this.session;
    if(this.best&&digest(s.tools.project.snapshot())!==this.best.hash&&reason!=='cancelled'){
      const prior=s.revisions.capture('Latest attempt');
      s.tools.project.replace(this.best.files);
      s.verification={ok:true,gate:this.best.gate,hash:this.best.hash,text:'Reselected checked snapshot'};
      s.history=[];
      s.pending=null;
      s.tools.notes?.clear();
      s.emit('restore',{...s.delta(prior.files),revision:this.best.id,gate:this.best.gate,text:'Selected the last checked revision. Latest attempt retained in history.'});
    }
    if(this.state!=='deliver'){
      if(!routes[this.state].includes('deliver'))this.move('work');
      this.move('deliver');
    }
    s.emit('stage',{stage:'deliver',text:s.verification?.gate==='smoke'?'Starter checks only · behavior unverified':s.verification?.ok?'Public checks passed':'Partial · no current passing checks'});
  }
}
module.exports={Workflow,testReport,routes};
