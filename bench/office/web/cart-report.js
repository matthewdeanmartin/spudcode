'use strict';
// Export aggregate numbers only. Keep submissions, prompts, grader evidence and traces local.
const fs=require('node:fs'),path=require('node:path');
const {models}=require('./cart-campaign');
const root=path.resolve(__dirname,'../../../.smallcode');
const max={stock:9,hard:21,returns:39,invoice:9,conflict:9,repair:39};
const conditions=['baseline','guided','agent-scripts'];
function read(tag){
  if(!/^[a-z0-9-]{1,32}$/.test(tag))throw Error('Choose a campaign');
  const ledger=JSON.parse(fs.readFileSync(path.join(root,'cart-cost-'+tag+'.json')));
  const audit=path.join(root,'cart-regrade-'+tag+'.json');
  const regrades=fs.existsSync(audit)?JSON.parse(fs.readFileSync(audit)):{};
  const rows=ledger.rows.map(row=>{
    if(path.basename(row.file)!==row.file)throw Error('Invalid record');
    const r=JSON.parse(fs.readFileSync(path.join(root,'benchmarks','spud-applets-cart-'+tag,row.file)));
    if(!models.includes(row.id)||!Object.hasOwn(max,row.phase)||!conditions.concat(['standard','alternate']).includes(row.condition)||
      r.score!==row.score||r.details.checks.length!==max[row.phase])throw Error('Invalid run '+row.file);
    const grades=regrades[row.file];
    const d=require('../../provider').diagnostics(r);
    const tools=(r.rounds||[r]).flatMap(run=>run.events).filter(e=>e.kind==='tool');
    return {model:row.id,task:row.phase,condition:row.condition,score:grades?.at(-1)??row.score,max:max[row.phase],
      stop:r.stopReason,app_js_chars:r.files['app.js'].length,requests:r.trace.length,tools:tools.length,rejected:tools.filter(e=>!e.ok).length,
      script_calls:tools.filter(e=>['bash','transform'].includes(e.name)).length,
      refactor_calls:tools.filter(e=>['find_references','rename_symbol'].includes(e.name)).length,
      interaction_calls:tools.filter(e=>e.name==='interact').length,
      seconds:row.seconds,reported_usd:r.cost?.toFixed(9),last_http:r.trace.at(-1)?.status,
      ...(row.profile?{original_score:row.score,preset:row.profile.name,baseline_context_kib:row.contextKiB,limit:row.profile.sampling.max_tokens,effort:row.profile.effort||'default',menu:row.condition==='guided'?'modular':row.condition==='agent-scripts'?'scripts':row.profile.toolMenu,
        reasoning:d.reasoning,output:d.output,cutoffs:d.cutoffs,issues:d.issues.join('|'),
        round_scores:r.rounds&&grades?grades.join('|'):r.rounds?.map(x=>x.score??'NA').join('|'),accepted:r.rounds?.at(-1).publicPass}:{})};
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
    if(ledger.reserved>1e-8||Math.abs(rows.reduce((s,r)=>s+Number(r.reported_usd||0),0)-(ledger.spent-ledger.unconfirmed))>1e-6)throw Error('Requests outstanding or charges do not reconcile');
    if(!rows.length)throw Error('No grades recorded');
    console.log(Object.keys(rows[0]).join(','));
    for(const row of rows)console.log(Object.values(row).join(','));
  }else{
    for(const task of ['stock','hard','returns'].filter(t=>rows.some(r=>r.task===t))){
      console.log(task,max[task],table(rows,task));
      console.table(matched(rows,task));
      for(const condition of conditions){
        const matched=rows.filter(r=>r.task===task&&r.condition===condition&&r.score!=null);
        const sum=k=>matched.reduce((s,r)=>s+Number(r[k]),0);
        console.log(condition,matched.length,'graded',sum('score'),'points',matched.filter(r=>r.score===r.max).length,'perfect',
          sum('script_calls'),'scripts',sum('interaction_calls'),'probes',sum('refactor_calls'),'refactors',sum('reported_usd').toFixed(6),'USD');
      }
    }
    for(const r of rows.filter(r=>r.task==='repair'))console.log('Repair',r.model,r.round_scores,r.accepted?'accepted':'incomplete');
    console.log('Total reported',ledger.spent-ledger.unconfirmed,'unconfirmed allowance',ledger.unconfirmed,'active',ledger.reserved);
  }
}
module.exports={read,table,matched};
