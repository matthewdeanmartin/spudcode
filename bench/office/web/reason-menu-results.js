'use strict';
// Offline scoring. Reuse the website thresholds and compare fresh controls.
const {economical}=require('./preset-results');
const {panel}=require('./reason-menu');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function measure(job,i){
  if(i==null)return;
  const rows=[...panel.search,...panel.validation].map(app=>job.rows.find(r=>r.app===app&&r.i===i&&r.valid&&r.phase!=='confirmation'));
  if(rows.some(r=>!r))return;
  const sum=key=>rows.reduce((s,r)=>s+r[key],0);
  return {i,rows,score:sum('score'),validation:rows.slice(2).reduce((s,r)=>s+r.score,0),seconds:sum('seconds'),cost:sum('cost')};
}
function assess(job){
  const base=measure(job,0),alt=measure(job,job.other);
  const failed=job.rows.some(r=>r.phase==='confirmation'&&r.i===job.other&&(!r.valid||r.score!==9));
  let result='keep';
  if(!job.finished||!base||!alt)result='incomplete';
  else if(failed)result='failed repeat';
  else if(alt.validation>6&&alt.validation>base.validation&&alt.score>base.score)result='accuracy';
  else if(alt.validation>6&&alt.validation>=base.validation&&economical(base,alt)&&
    [...base.rows,...alt.rows].every(r=>r.priced))result='efficiency';
  return {base,alt,result,change:['accuracy','efficiency'].includes(result)};
}
function record(r){
  const calls=r.trace||[];
  const known=calls.filter(c=>Number.isFinite(c.tokens)&&Number.isFinite(c.reasoningTokens));
  const total=(list,k)=>list.reduce((s,t)=>s+t[k],0);
  const complete=known.length&&known.length===calls.length;
  return {requests:calls.length,priced:!!calls.length&&calls.every(c=>Number.isFinite(c.cost)),
    reported:known.length,reasoning:complete?total(known,'reasoningTokens'):null,
    other:complete?total(known,'tokens')-total(known,'reasoningTokens'):null,
    length:calls.filter(t=>t.finish==='length').length,
    writes:r.events.filter(e=>e.kind==='change').length,
    providers:[...new Set(calls.map(t=>t.provider).filter(Boolean))].join(' / ')};
}
function collect(dir){
  const p=JSON.parse(fs.readFileSync(path.join(dir,'progress.txt'),'utf8'));
  const attempts=[],results=[];
  let end=p.started;
  for(const [k,j] of p.jobs.entries()){
    for(const [index,row] of j.rows.entries()){
      const file=path.join(dir,k+'-'+index+'-'+row.app+'.json');
      const cell=j.cells[row.i];
      if(fs.existsSync(file)){
        const r=JSON.parse(fs.readFileSync(file));
        assert.equal(r.target,'site');assert.equal(r.model,j.model);
        assert.equal(r.editingMode,j.base.editingMode);
        assert.equal(r.tuning.toolMenu,cell.toolMenu);
        assert.equal(r.tuning.sampling.reasoning?.effort||'default',cell.effort);
        const menus=r.events.find(e=>e.kind==='input')?.tools;
        if(menus)assert.equal(menus.length,j.base.editingMode==='whole-files'?0:cell.toolMenu==='compact'?3:5);
        end=Math.max(end,r.started+r.elapsedMs);
        Object.assign(row,record(r));
      }else assert.equal(row.valid,false);
      attempts.push({model:j.model,editingMode:j.base.editingMode,...cell,...row});
    }
    const {base,alt,result,change}=assess(j),best=j.cells[j.other];
    results.push({model:j.model,mode:j.base.editingMode,temperature:j.base.sampling.temperature,top_p:j.base.sampling.top_p,
      adaptive:j.base.adaptive,hints:j.base.hints,effort:best?.effort,menu:best?.toolMenu,
      baseline:base?.score,alternative:alt?.score,baselineValidation:base?.validation,alternativeValidation:alt?.validation,
      baselineSeconds:base?.seconds,alternativeSeconds:alt?.seconds,baselineCost:base?.cost,alternativeCost:alt?.cost,result,change});
  }
  return {p,attempts,results,minutes:(end-p.started)/60000};
}
function publish(dir){
  const {p,attempts,results,minutes}=collect(dir);
  assert.ok(p.attempts<=142&&p.spent<=2&&p.jobs.every(j=>!j.active)&&p.attempts===attempts.length);
  const root=path.resolve(__dirname,'../../../');
  const presets=JSON.parse(fs.readFileSync(path.join(root,'src/spud/website-presets.json')));
  for(const [k,r] of results.entries()){
    if(!r.change)continue;
    const job=p.jobs[k],{model,base}=job;
    const {editingMode,adaptive,every,repair,hints,sampling}=base;
    const id='website/'+model,previous=presets.find(item=>item.id===id);
    const next={id,model,name:'Web · '+model.split('/')[1],version:base.target==='site'?base.version+1:1,
      editingMode,adaptive,every,repair,hints,sampling,toolMenu:r.menu,effort:r.effort,
      reason:r.result==='accuracy'?'Website validation improved from '+r.baselineValidation+' to '+r.alternativeValidation+' of 18.':
        'Same four-site total with lower latency or cost at the same response limit.'};
    if(previous){
      assert.ok(previous.version===base.version||JSON.stringify(previous)===JSON.stringify(next));
      Object.assign(previous,next);
    }else presets.push(next);
  }
  const csv=(name,rows)=>{
    const keys=[...new Set(rows.flatMap(row=>Object.keys(row)))];
    const quote=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"';
    fs.writeFileSync(path.join(root,'bench/results/'+name+'.csv'),[keys.join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\n')+'\n');
  };
  csv('reason-menu-attempts',attempts);csv('reason-menu-models',results);
  fs.writeFileSync(path.join(root,'src/spud/website-presets.json'),JSON.stringify(presets,null,2)+'\n');
  console.log(attempts.length,minutes,results.filter(r=>r.change).map(r=>r.model));
}
if(require.main===module)publish(process.argv[2]);
module.exports={assess,collect,record};

