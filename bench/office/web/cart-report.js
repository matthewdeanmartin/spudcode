'use strict';
// Export aggregate numbers only. Keep submissions, prompts, grader evidence and traces local.
const fs=require('node:fs'),path=require('node:path');
const {models}=require('./cart-campaign');
const root=path.resolve(__dirname,'../../../.smallcode');
const max={stock:9,hard:21,returns:39};
const conditions=['baseline','guided','agent-scripts'];
function read(tag){
  if(!/^[a-z0-9-]{1,32}$/.test(tag))throw Error('Choose a campaign');
  const ledger=JSON.parse(fs.readFileSync(path.join(root,'cart-cost-'+tag+'.json')));
  const rows=ledger.rows.map(row=>{
    if(path.basename(row.file)!==row.file)throw Error('Invalid record');
    const r=JSON.parse(fs.readFileSync(path.join(root,'benchmarks','spud-applets-cart-'+tag,row.file)));
    if(!models.includes(row.id)||!Object.hasOwn(max,row.phase)||!conditions.includes(row.condition)||
      r.score!==row.score||r.details.checks.length!==max[row.phase])throw Error('Invalid run '+row.file);
    const tools=r.events.filter(e=>e.kind==='tool');
    return {model:row.id,task:row.phase,condition:row.condition,score:row.score,max:max[row.phase],
      stop:r.stopReason,app_js_chars:r.files['app.js'].length,requests:r.trace.length,tools:tools.length,rejected:tools.filter(e=>!e.ok).length,
      script_calls:tools.filter(e=>['bash','transform'].includes(e.name)).length,
      refactor_calls:tools.filter(e=>['find_references','rename_symbol'].includes(e.name)).length,
      interaction_calls:tools.filter(e=>e.name==='interact').length,
      seconds:row.seconds,reported_usd:r.cost?.toFixed(9),last_http:r.trace.at(-1)?.status};
  });
  return {rows,ledger};
}
function table(rows,task){
  const chosen=rows.filter(r=>r.task===task&&r.score!=null);
  const lines=[];
  for(const id of models){
    const group=chosen.filter(r=>r.model===id);
    if(!rows.some(r=>r.model===id&&r.task===task))continue;
    lines.push('| '+[id,...conditions.map(c=>group.find(r=>r.condition===c)?.score??'—'),
      group.length?'$'+group.reduce((s,r)=>s+Number(r.reported_usd),0).toFixed(5):'—'].join(' | ')+' |');
  }
  return ['| Model | Baseline | Guided | Autonomous | Graded USD |','| --- | ---: | ---: | ---: | ---: |',...lines].join('\n');
}
function matched(rows,task){
  const grades=rows.filter(r=>r.task===task&&r.score!=null);
  const complete=models.filter(id=>conditions.every(c=>grades.some(r=>r.model===id&&r.condition===c)));
  return conditions.map(condition=>{
    const cells=grades.filter(r=>r.condition===condition&&complete.includes(r.model));
    if(cells.length!==complete.length)throw Error('Duplicate grades');
    const sum=k=>cells.reduce((s,r)=>s+Number(r[k]),0);
    return {condition,count:cells.length,points:sum('score'),possible:sum('max'),
      perfect:cells.filter(r=>r.score===r.max).length,truncated:cells.filter(r=>r.stop==='truncated').length,
      seconds:sum('seconds'),usd:sum('reported_usd').toFixed(6)};
  });
}
if(require.main===module){
  const {rows,ledger}=read(process.argv[2]);
  if(process.argv.includes('--csv')){
    if(ledger.reserved>1e-8)throw Error('Requests outstanding');
    console.log(Object.keys(rows[0]).join(','));
    for(const row of rows)console.log(Object.values(row).join(','));
  }else{
    for(const task of Object.keys(max)){
      console.log(task,max[task],table(rows,task));
      console.table(matched(rows,task));
      for(const condition of conditions){
        const matched=rows.filter(r=>r.task===task&&r.condition===condition&&r.score!=null);
        const sum=k=>matched.reduce((s,r)=>s+Number(r[k]),0);
        console.log(condition,matched.length,'graded',sum('score'),'points',matched.filter(r=>r.score===r.max).length,'perfect',
          sum('script_calls'),'scripts',sum('interaction_calls'),'probes',sum('refactor_calls'),'refactors',sum('reported_usd').toFixed(6),'USD');
      }
    }
    console.log('Total reported',ledger.spent-ledger.unconfirmed,'unconfirmed allowance',ledger.unconfirmed,'active',ledger.reserved);
  }
}
module.exports={read,table,matched};
