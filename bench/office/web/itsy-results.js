'use strict';
// Summarize private recordings without publishing prompts, code, or provider IDs.
const fs=require('node:fs'),path=require('node:path');
function summarize(r,retry=false){
  const summaries=r.events.filter(e=>e.kind==='turn_summary');
  const hints=summaries.filter(e=>e.assist&&e.turn<summaries.length).map(e=>e.assist);
  const tokens=k=>r.events.reduce((n,e)=>n+(e.kind==='usage'?e[k]||0:0),0);
  const failed=r.events.filter(e=>e.kind==='tool'&&e.name==='patch'&&!e.ok);
  const recovered=failed.filter(e=>r.events.some(c=>c.kind==='change'&&c.target===e.target&&c.turn>e.turn&&c.turn<=e.turn+2));
  return {round:r.round,model:r.model,task:r.officeTask,mode:r.editingMode==='whole-files'?r.editingMode:r.tuning.toolMenu,
    temperature:r.tuning.sampling.temperature,retry:Number(retry),
    score:r.providerError||r.noResponse||r.stopReason==='error'?null:r.score,stop:r.events.some(e=>e.kind==='error'&&/^(EPERM|EBUSY|EACCES):.*rename/.test(e.text))?'ledger':r.providerError?'provider':r.stopReason,
    ...(r.campaign?.startsWith('Public checks')?{policy:r.publicPolicy,routeEvents:r.events.filter(e=>e.kind==='public_route').map(e=>e.action).join('|')}:{}),
    ...(r.campaign?.startsWith('SmallCode forks')?{forkEvents:summaries.filter(e=>e.fork).map(e=>e.fork).join('|')}:{}),
    turns:summaries.length,assists:hints.join('|'),failedPatches:failed.length,editedWithinTwo:recovered.length,
    input:tokens('input'),output:tokens('output'),seconds:r.elapsedMs/1000,cost:r.cost??0,unpriced:r.trace.filter(t=>!Number.isFinite(t.cost)).length};
}
function paired(rows,rounds='ABCD'){
  const groups=new Map();
  for(const r of rows){
    if(r.round==='calibration'||!Number.isFinite(r.score))continue;
    const key=r.model+'/'+r.task;
    if(!groups.has(key))groups.set(key,{});
    const group=groups.get(key);
    if(group[r.round])throw Error('Duplicate grade for '+key+' '+r.round);
    group[r.round]=r;
  }
  return [...groups.values()].filter(g=>[...rounds].every(k=>g[k]));
}
function stats(rows){
  const sum=k=>rows.reduce((n,r)=>n+r[k],0);
  return {n:rows.length,points:sum('score'),perfect:rows.filter(r=>r.score===9).length,
    seconds:Math.round(sum('seconds')),cost:+sum('cost').toFixed(6),input:sum('input'),output:sum('output'),
    helped:rows.filter(r=>r.assists).length,stalls:rows.filter(r=>r.stop==='stalled').length,
    failed:sum('failedPatches'),recovered:sum('editedWithinTwo')};
}
function read(dir){
  return fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>summarize(JSON.parse(fs.readFileSync(path.join(dir,f))),f.endsWith('.retry.json')));
}
if(require.main===module){
  const rows=process.argv.slice(2).flatMap(read),rounds=rows[0]?.policy||rows[0]?.forkEvents!==undefined?'AB':'ABCD',groups=paired(rows,rounds);
  console.error('Matched blocks',groups.length);
  for(const round of rounds)console.error(round,stats(groups.map(g=>g[round])));
  const keys=Object.keys(rows[0]);
  console.log(keys.join(','));
  for(const r of rows)console.log(keys.map(k=>r[k]).join(','));
}
module.exports={read,summarize,paired,stats};
