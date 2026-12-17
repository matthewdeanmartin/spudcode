'use strict';
// Secondary measures only. Never change the exact-reference grade.
function evidence(r){
  if(r.mode!=='hunt'||!Array.isArray(r.events)||!Array.isArray(r.details?.checks))return;
  const paths=refs=>refs.split(/\s+/).map(x=>x.split(':')[0]).sort().join(' ');
  const fileHits=r.details.checks.filter(c=>c.actual&&paths(c.expected)===paths(c.actual)).length;
  const seen=new Set(),seenPaths=new Set();
  const tools=r.events.filter(e=>e.kind==='tool');
  const usage=r.events.filter(e=>e.kind==='usage');
  const sum=key=>usage.length&&usage.every(e=>Number.isSafeInteger(e[key]))?usage.reduce((s,e)=>s+e[key],0):null;
  let repeats=0,readRepeats=0;
  for(const e of r.events){
    if(e.kind!=='request')continue;
    const key=JSON.stringify([e.name,e.args??e.target]);
    if(seen.has(key))repeats++;
    seen.add(key);
    if(e.name==='read_file'&&e.args?.path){
      if(seenPaths.has(e.args.path))readRepeats++;
      seenPaths.add(e.args.path);
    }
  }
  const names=Object.keys(r.initial||{});
  const first=tools.find(e=>e.ok&&names.some(n=>e.target===n||e.text?.includes(n)));
  return {fileHits,failed:tools.filter(e=>!e.ok).length,repeats,readRepeats,
    outputBytes:tools.reduce((s,e)=>s+Buffer.byteLength(e.text||''),0),
    firstPathMs:first?first.at-r.events[0].at:null,
    inputTokens:sum('input'),outputTokens:sum('output'),answered:r.events.some(e=>e.kind==='answer'&&e.text?.trim()),
    passed:r.details.checks.map(c=>c.passed===true)};
}
module.exports={evidence};
