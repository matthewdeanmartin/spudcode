'use strict';
// Read only the campaign ledger. Neither prompts nor completions are published.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {panel,ranked,profile}=require('./preset-search');
function four(job,i){
  if(i==null)return;
  const rows=[...panel.search,...panel.validation].map(app=>job.rows.find(r=>r.i===i&&r.valid&&r.app===app&&r.phase!=='confirmation'));
  if(rows.some(r=>!r))return;
  const sum=k=>rows.reduce((s,r)=>s+r[k],0);
  return {rows,score:sum('score'),seconds:sum('seconds'),cost:sum('cost')};
}
// Time and price are secondary. Require a material gain across several sites
// with identical budgets. A cheap failure never counts as a useful saving.
function economical(base,alt){
  if(!base||!alt||alt.score!==base.score||alt.score===0)return false;
  const saves=k=>base[k]>0&&alt[k]<=base[k]*0.75&&alt.rows.filter((r,i)=>r[k]<base.rows[i][k]).length>=3;
  return (saves('seconds')||saves('cost'))&&alt.seconds<=base.seconds*1.1&&alt.cost<=base.cost*1.1;
}
function assess(j){
  const job={...j,panel};
  const validation=ranked(job,'validation'),training=ranked(job,'search');
  const baseline=validation.find(x=>x.i===0);
  const challenger=training.find(x=>x.i!==0);
  const other=validation.find(x=>x.i===challenger?.i);
  const proof=j.rows.find(r=>r.phase==='confirmation'&&r.valid&&r.score===9);
  const confirmed=proof&&validation.find(x=>x.i===proof.i&&x.points===18&&training.some(t=>t.i===x.i&&t.points===18));
  const candidate=confirmed||other;
  let winner,decision;
  if(!j.finished)decision=j.stopped||'incomplete';
  else if(!baseline)decision='missing baseline';
  else if(confirmed?.i===0){winner=baseline;decision='confirmed baseline'}
  else if(!candidate)decision='incomplete validation';
  else if(candidate.points>baseline.points){winner=candidate;decision='improved'}
  else if(baseline.points>0&&training.some(t=>t.i===0)){
    winner=baseline;decision=baseline.points===candidate.points?'tie, keep baseline':'keep baseline';
  }else decision='insufficient evidence';
  // Only add a new automatic default on a held-out gain or two perfect
  // hardest-task runs with perfect scores everywhere else.
  // At most six structural points across two sites. Require evidence
  // that a candidate passed at least one real interaction.
  const base=four(job,0),alt=four(job,candidate?.i);
  const spread=training.map(t=>t.points);
  const failedRepeat=job.rows.some(r=>r.phase==='confirmation'&&r.i===candidate?.i&&(!r.valid||r.score!==9));
  const bothValid=j.finished&&base&&alt&&candidate?.i!==0&&candidate.points>6&&!failedRepeat;
  const efficient=bothValid&&candidate.points>=baseline.points&&economical(base,alt);
  const ship=!!(bothValid&&((candidate.points>baseline.points&&alt.score>base.score)||efficient));
  if(ship&&efficient){decision='same points, lower cost and time';winner=candidate}
  else if(failedRepeat&&baseline){decision='keep baseline after failed repeat';winner=baseline}
  else if(decision==='improved'&&!ship){decision='gain too weak for automatic use';winner=baseline}
  else if(decision==='insufficient evidence'&&baseline&&baseline.points>0&&candidate?.points===baseline.points)decision='validation tied, incomplete search';
  return {baseline,candidate,winner,decision,ship,confirmed,base,alt,spread,efficient};
}
function generate(p){
  assert.ok(p.attempts<=480&&p.spent<=2.000001);
  assert.deepEqual(p.jobs.map(j=>j.model),panel.models);
  const result=[],presets=[],attempts=[];
  for(const j of p.jobs){
    assert.ok(j.rows.length<=24);
    const {baseline,candidate,winner,decision,ship,confirmed,base,alt,spread,efficient}=assess(j);
    const preset=winner&&profile(j,winner.i);
    const reported=j.rows.reduce((s,r)=>s+r.cost,0);
    const model=j.model;
    result.push([model,j.rows.length,j.rows.filter(r=>!r.valid).length,reported.toFixed(7),baseline?.points,candidate?.points,
      decision,!!confirmed,ship,winner?.i,preset?.editingMode,preset?.sampling.temperature,preset?.sampling.top_p,preset?.adaptive,preset?.hints,spread.length,spread.at(-1),spread[0],spread.filter(n=>n===18).length,
      base?.score,alt?.score,base?.seconds.toFixed(2),alt?.seconds.toFixed(2),base?.cost.toFixed(7),alt?.cost.toFixed(7),candidate?.i]);
    if(ship){
      const {adaptive,every,repair,hints,editingMode,sampling}=preset;
      const reason=(efficient?'Same four-site total with lower cost and time.':decision==='improved'?'Validation improved from '+baseline.points+' to '+winner.points+' of 18.':'The baseline passed all four websites.')+
        (confirmed?' Two perfect Stock Cart trials.':j.rows.some(t=>t.i===winner.i&&t.phase==='confirmation')?' Stock Cart repeat did not confirm a perfect score.':' One trial per validation website.');
      presets.push({model,id:'website/'+model,'version':1,name:'Web · '+model.split('/')[1],
        editingMode,adaptive,every,repair,hints,sampling,reason});
    }
    for(const r of j.rows){
      const c=j.cells[r.i];
      attempts.push([model,r.i,r.phase,r.app,c.editingMode,c.temperature,c.top_p,c.adaptive,c.hints,r.valid,r.score,r.reason,r.seconds,r.cost]);
    }
  }
  return {presets,result,attempts};
}
if(require.main===module){
  const p=JSON.parse(fs.readFileSync(path.join(process.argv[2],'combined.txt')));
  assert.ok(p.jobs.every(j=>j.finished)&&p.end<=p.deadline);
  const {presets,result,attempts}=generate(p);
  const csv=(name,cols,rows)=>fs.writeFileSync(path.join(__dirname,'../../results/'+name+'.csv'),[cols,...rows.map(row=>row.map(x=>{
    const s=String(x??'');return /[",\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  }).join(','))].join('\n')+'\n');
  csv('web-preset-results','model,attempts,invalid,reported_usd,baseline_of_18,challenger_of_18,decision,confirmed,automatic,candidate_index,editing_mode,temperature,top_p,adaptive,hints,valid_pairs,search_low,search_high,perfect_pairs,base_total,alternative_total,base_seconds,alternative_seconds,base_usd,alternative_usd,challenger_index',result);
  csv('web-preset-attempts','model,candidate_index,phase,app,editing_mode,temperature,top_p,adaptive,hints,valid,score,reason,seconds,reported_usd',attempts);
  fs.writeFileSync(path.join(__dirname,'../../../src/spud/website-presets.json'),JSON.stringify(presets,null,2)+'\n');
  console.log(presets.length,'presets from',attempts.length,'attempts');
}
module.exports={assess,generate,economical};

