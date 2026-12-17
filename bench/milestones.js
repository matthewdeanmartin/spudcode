'use strict';
// Score existing recordings without executing commands, loading a model or sending data.
const fs=require('node:fs'),path=require('node:path');
const {measure,totals}=require('../ui/milestones');

function report(inputs){
  const attempts=[];
  for(const input of inputs){
    const root=fs.lstatSync(input);
    const files=root.isDirectory()?fs.readdirSync(input,{withFileTypes:true})
      .filter(d=>d.isFile()&&d.name.endsWith('.json')&&!d.name.endsWith('.summary.json'))
      .map(d=>path.join(input,d.name)):[input];
    for(const file of files){
      const stat=fs.lstatSync(file);
      if(!stat.isFile()||stat.size>32*1024*1024)throw Error('Expected a recording under 32 MiB');
      const run=JSON.parse(fs.readFileSync(file,'utf8'));
      if(!Array.isArray(run.events)||!run.events.length)throw Error('Expected a recording with events');
      const {model,app,mode,stopReason}=run;
      if(['shell','hunt'].includes(mode))continue;
      attempts.push({model:model||'Session',app:app||'Session',mode,stopReason,...measure(run)});
    }
  }
  const groups=Map.groupBy(attempts,r=>r.model);
  return {attempts,models:[...groups].map(([model,rows])=>({model,...totals(rows)}))};
}
if(require.main===module){
  const inputs=process.argv.slice(2);
  if(!inputs.length)console.log('Usage: node bench/milestones.js <run.json or batch directory> [...]');
  else console.log(JSON.stringify(report(inputs),null,2));
}
module.exports={report};
