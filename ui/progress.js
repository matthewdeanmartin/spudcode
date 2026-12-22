'use strict';
// Work out how far a run has got from its recorded events. No DOM, no model.
// Shared by the Gallery, benchmark pages, the workspace and the tests.
function makeProgress(){
  // Of saved SpudCode benchmark runs that failed this many public checks, the share
  // that passed one later. Measured December 2026 on 2,671 runs of mixed models and
  // tasks, mostly hosted. Refresh when the harness changes much.
  const odds=[null,.31,.20,.17];
  const edits=new Set(['change','edit','restore']);
  function lines(events){
    let added=0,removed=0;
    const files=new Set();
    for(const e of events){
      if(!edits.has(e.kind))continue;
      for(const f of Array.isArray(e.files)?e.files:[])if(f?.path)files.add(f.path);
      for(const line of typeof e.diff==='string'?e.diff.split('\n'):[]){
        if(line.startsWith('+ '))added++;
        else if(line.startsWith('- '))removed++;
      }
    }
    return {added,removed,files:files.size};
  }
  // One verdict per check. A tool call can carry an automatic check of its own.
  function verdict(e){
    if(e.kind==='check'&&!e.independent&&!['smoke','layout','syntax','probe','stability','scaffold'].includes(e.gate))return e.ok;
    if(e.kind!=='tool')return;
    if(e.automaticCheck)return e.automaticCheck.ok;
    return e.name==='run_tests'?e.ok:undefined;
  }
  // Split repeated attempts. Each one gets its own time limit.
  function attempts(events){
    const out=[];
    for(const e of events){
      // The task message arrives before the first try and belongs to it.
      if(!out.length||e.kind==='attempt'&&out.at(-1).some(x=>x.kind!=='task'))out.push([]);
      out.at(-1).push(e);
    }
    return out.map((list,i)=>({number:list.find(e=>e.kind==='attempt')?.attempt||i+1,ms:Math.max(0,(list.at(-1)?.at||0)-(list[0]?.at||0)),
      ...lines(list),replies:list.filter(e=>e.kind==='response').length,stop:list.findLast(e=>e.kind==='stop')?.reason}));
  }
  function measure(events,{limit,live,now=Date.now()}={}){
    const replies=[];
    let used=0,known=true,waiting,failed=0,passed=false,grade,best,tests;
    for(const e of events){
      if(e.kind==='attempt'){failed=0;passed=false}
      if(e.kind==='input')waiting=e.at;
      if(e.kind==='response'||e.kind==='stop')waiting=undefined;
      if(e.kind==='usage'){
        if(Number.isFinite(e.output)){
          used+=e.output;
          if(e.ms>0&&e.output>0)replies.push({tokens:e.output,ms:e.ms});
        }else known=false;
      }
      if(e.kind==='grade'){grade=e;if(!best||e.score>best.score)best=e}
      if(Number.isFinite(e.tests?.total)&&e.tests.total>0)tests=e.tests;
      const ok=verdict(e);
      if(ok===false)failed++;
      if(ok)passed=true;
    }
    const last=replies.at(-1);
    let reply;
    if(waiting!=null){
      const tokens=live?.tokens||0,elapsed=Math.max(0,now-waiting);
      // Speed from this reply once it is moving, otherwise from the previous one.
      const moving=live&&live.at-live.first>2000&&tokens>10;
      const speed=moving?tokens/(live.at-live.first)*1000:last?last.tokens/last.ms*1000:undefined;
      const room=Number.isFinite(limit)?Math.max(0,limit-used):Infinity;
      const expected=last?Math.min(last.tokens,room):undefined;
      const left=expected==null||!speed?undefined:live?(expected-tokens)/speed*1000:last.ms-elapsed;
      reply={tokens,speed,target:live?.target,thinking:!!live?.thinking,first:!last,elapsed,
        share:live&&expected?tokens/expected:undefined,
        // Past the previous length there is nothing left to estimate from.
        left:left>0?left:undefined,over:left<=0};
    }
    return {used:used+(waiting!=null&&live?live.tokens:0),known,failed,passed,grade,best,tests,reply,
      odds:passed||!failed?undefined:odds[Math.min(failed,odds.length-1)],...lines(events)};
  }
  return {measure,attempts,lines,odds};
}
const runProgress=makeProgress();
if(typeof module!=='undefined')module.exports=runProgress;
