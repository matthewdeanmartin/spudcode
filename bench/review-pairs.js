'use strict';
// Compare two repair routes without sharing any messages or intermediate edits.
async function compare({files,limit,request,check}){
  const rows=[];
  for(const role of ['repair','review']){
    const starter=structuredClone(files);
    const trace=[];
    let revision=starter,feedback='';
    for(const stage of [role,'repair']){
      const run=await request({stage,files:structuredClone(revision),feedback,limit:Math.floor(limit/2)});
      if(stage==='repair')revision=run.files;
      const report=await check(structuredClone(revision));
      trace.push({stage,usage:run.usage,report,findings:run.findings||[]});
      feedback=stage==='review'?JSON.stringify(run.findings):report.public;
    }
    rows.push({role,files:revision,trace,perfect:trace[1].report.perfect,
      regression:trace[0].report.passed>trace[1].report.passed,
      cost:trace.every(r=>Number.isFinite(r.usage?.cost))?trace.reduce((sum,r)=>sum+r.usage.cost,0):null});
  }
  return rows;
}
module.exports={compare};
