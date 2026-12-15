'use strict';
// Offline only. No imports from submitted code and no model calls.
const fs = require('node:fs');
const path = require('node:path');

function summarize(records) {
  return records.map(r=>{
    const first = r.attempts[0];
    const selected = r.attempts[r.selected];
    const second = r.attempts[1];
    const firstMs = first?.checkedMs ?? r.elapsedMs;
    return {
      model:r.model, draft:first?.grade?.score ?? null, final:selected?.grade?.score ?? null,
      decision:r.reason, requests:r.trace.length, firstMs,
      extraMs:second ? r.elapsedMs-firstMs : 0,
      wallMs:r.wallMs,
      cost:r.trace.every(t=>Number.isFinite(t.cost)) ?
        r.trace.reduce((s,t)=>s+t.cost,0) : null,
    };
  });
}

function read(location) {
  const parse = name=>JSON.parse(fs.readFileSync(name,'utf8'));
  const records = fs.statSync(location).isDirectory() ?
    fs.readdirSync(location).filter(f=>f.endsWith('.json')).map(f=>parse(path.join(location,f))) :
    [parse(location)].flat();
  if (records.some(r=>!r.wallMs || !Array.isArray(r.attempts))) throw new Error('Expected completed single-file reports');
  return records.sort((a,b)=>a.startedAt.localeCompare(b.startedAt));
}
if (require.main===module) console.table(summarize(read(process.argv[2])));
module.exports = {read,summarize};
