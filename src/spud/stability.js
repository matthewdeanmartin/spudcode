'use strict';
// Compare runner identities and outcomes only. Logs, timestamps and generated
// values differ even when every test has the same outcome.
function sample(result){
  const text=result.transcript??result.text??'';
  const failures=[...text.matchAll(/^(?:FAILED |not ok \d+ - |FAIL\s+|\[-\] )([^\n]+?)(?: - .*|$)/gm)].map(m=>m[1].trim());
  const names=[...text.matchAll(/^(?:ok \d+ - |ok \d+ |# Subtest: )(.+)$/gm)].map(m=>m[1].trim());
  const counts=[...text.matchAll(/(?:^# (?:pass|fail) \d+|\b\d+ (?:passed|failed|skipped|runs?|failures?|errors?|skips?)\b(?!\/s)|(?:Passed|Failed|Skipped):\s*\d+)/gm)].map(m=>m[0]);
  const incomplete=result.unavailable||result.gate==='layout'||/ETIMEDOUT|ENOBUFS|No passing tests detected/.test(result.text||'');
  return {state:incomplete?'inconclusive':result.ok?'passed':'failed',failures:[...new Set(failures)].sort(),names:names.sort(),counts:counts.sort()};
}
async function stability(run,repeat,signal){
  const samples=[];
  for(let i=0;i<repeat;i++){
    signal?.throwIfAborted();
    try{samples.push(sample(await run()))}
    catch{signal?.throwIfAborted();samples.push({state:'inconclusive'})}
    if(samples.at(-1).state==='inconclusive')break;
  }
  const complete=samples.length===repeat&&samples.every(s=>s.state!=='inconclusive');
  const varied=new Set(samples.map(s=>JSON.stringify(s))).size>1;
  const state=!complete?'inconclusive':varied?'inconsistent':samples[0].state;
  const ids=[...new Set(samples.flatMap(s=>s.failures||[]))].join(', ').slice(0,240);
  return {ok:state==='passed',gate:'stability',stability:{state,samples,repeat},
    text:'Stability '+state+' ('+samples.length+'/'+repeat+'): '+samples.map(s=>s.state).join(', ')+(ids?'\nFailures: '+ids:'')};
}
module.exports={stability};
