'use strict';
// Only allowlisted metrics leave the private run directories.
const fs=require('node:fs'),path=require('node:path');
const cohort=require('./results/capability-v1.json').map(r=>r.model);
function summarize(dir,app){
  return cohort.map(model=>{
    const file=path.join(dir,model.replace('/','-')+'.json');
    const r=JSON.parse(fs.readFileSync(file,'utf8'));
    if(r.model!==model||r.app!==app)throw Error('Wrong cohort input');
    const events=r.events,tools=events.filter(e=>e.kind==='tool');
    return {model,score:r.score,elapsedMs:r.elapsedMs,stop:r.stopReason,
      tools:r.toolCalls,failedTools:tools.filter(e=>!e.ok).length,
      checks:events.filter(e=>e.stage==='verify').length,
      recovery:events.filter(e=>e.stage==='recover').length,
      restored:events.some(e=>e.kind==='restore'),verified:r.verification?.ok,
      lastStatus:r.trace.at(-1)?.status,requests:r.trace.length,
      input:events.reduce((n,e)=>n+(e.input||0),0),output:events.reduce((n,e)=>n+(e.output||0),0),
      cost:r.trace.reduce((n,e)=>n+(e.cost||0),0),
      missing:r.details.missing,ui:r.details.ui,tests:r.details.tests,caughtBroken:r.details.caughtBroken,
      passed:r.details.checks.map(c=>!!c.passed),image:r.image};
  });
}
function generate(base,kiosk,dating){
  const runs={baseline:summarize(base,'kiosk'),kiosk:summarize(kiosk,'kiosk'),dating:summarize(dating,'dating')};
  const sum=list=>list.reduce((n,r)=>n+(r.score||0),0);
  const shown=r=>r.score??'Missing';
  const seconds=r=>(r.elapsedMs/1000).toFixed(1);
  const cell=r=>shown(r)+' · '+seconds(r)+'s';
  const rows=cohort.map((model,i)=>{
    const k=runs.kiosk[i],d=runs.dating[i];
    return '| '+[model,cell(runs.baseline[i]),cell(k),k.tests,cell(d),k.stop+' / '+d.stop].join(' | ')+' |';
  });
  const stats=Object.entries(runs).map(([name,list])=>{
    const cost=list.reduce((n,r)=>n+r.cost,0);
    const stops=list.filter(r=>r.stop==='turn_budget').length;
    const complete=list.filter(r=>r.score!=null&&!r.missing?.length).length;
    return '| '+[name,sum(list)+'/90',complete,stops,'$'+cost.toFixed(5)].join(' | ')+' |';
  });
  return {stats,rows,runs};
}
if(require.main===module){
  const result=generate(...process.argv.slice(2));
  console.log(JSON.stringify(result,null,2));
}
module.exports={summarize,generate};
