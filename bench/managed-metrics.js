'use strict';
// Offline analysis of saved managed sessions. The only input is result data.
const {read}=require('./summarize-single-file');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');

function measure(r) {
  const first=r.attempts[0],final=r.attempts[r.selected];
  assert.ok(r.trace.length>=1 && r.trace.length<=2);
  assert.ok(r.trace.every(t=>!t.toolsOffered));
  for (const item of r.attempts) {
    if (item.source) assert.equal(item.hash,createHash('sha256').update(item.source).digest('hex'));
    if (item.grade?.checks) {
      assert.equal(item.grade.score,item.grade.checks.filter(c=>c.passed).length);
    }
    if (item.gradingError) throw new Error('Incomplete grader for '+r.model);
  }
  if (r.selected===1) {
    assert.ok(first.check.passed.every(i=>final.check.passed.includes(i)));
    assert.ok(final.check.passed.length>first.check.passed.length);
  }
  const stats=r.environment.metrics;
  const sum=(rows,key)=>rows.reduce((n,row)=>n+(row[key]||0),0);
  return {
    model:r.model, draft:first.grade?.score??null, score:final?.grade?.score??null,
    delivered:Number(Boolean(final?.grade)),reason:r.outcome?.stop??r.reason,
    calls:r.trace.length,input:sum(r.trace,'input'),output:sum(r.trace,'output'),
    cost:sum(r.trace,'cost'),requestMs:sum(r.trace,'ms'),setupMs:stats[0].wallMs,
    totalMs:r.wallMs+stats[0].wallMs, cpuMs:Math.round(sum(stats,'cpuMs')),
    peakMiB:Math.ceil(Math.max(...stats.map(s=>s.peakBytes))/1048576)
  };
}

function summarize(records) {
  const rows=records.map(measure);
  const totals={};
  for (const row of rows) {
    for (const [key,value] of Object.entries(row)) {
      if(typeof value==='number') totals[key]=key==='peakMiB'?Math.max(totals[key]||0,value):(totals[key]||0)+value;
    }
  }
  totals.tokensPerPass=totals.score ? Math.round(totals.output/totals.score) : null;
  totals.missing=rows.length-totals.delivered;
  totals.gradedZero=rows.filter(r=>r.score===0).length;
  totals.meanDelivered=totals.delivered ? totals.score/totals.delivered : null;
  totals.partialScores=records.flatMap(r=>r.attempts.flatMap(a=>a.partialGrade?[a.partialGrade.score]:[]));
  const requests=records.flatMap(r=>r.trace);
  totals.unreportedUsage=requests.filter(e=>e.output==null).length;
  totals.reasoningCoverage=requests.filter(e=>e.reasoningTokens!=null).length;
  totals.reportedReasoning=totals.reasoningCoverage ?
    requests.reduce((n,e)=>n+(e.reasoningTokens??0),0) : null;
  return {rows,totals};
}
if (require.main===module) {
  for (const location of process.argv.slice(2)) {
    const {rows,totals}=summarize(read(location));
    console.table(rows);
    console.log(location,totals);
  }
}
module.exports={summarize};
