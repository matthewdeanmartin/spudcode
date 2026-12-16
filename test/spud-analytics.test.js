'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const calc=require('../ui/analytics');
const {personal,published}=require('../src/spud/metrics');
const {Benchmarks}=require('../src/spud/benchmarks');
const data=published(['runs','template-runs','skill-runs','tdd-runs'].flatMap(name=>require('../ui/'+name+'.json')));
const run=(model,score,elapsedMs=100,revision='abc')=>({status:'finished',provider:'local',started:1,mode:'guided',app:'dating',model,score,elapsedMs,revision});
test('120 public observations agree with the six published challenge totals and contain no private traces',()=>{
  assert.equal(data.length,120);
  assert.ok(data.every(r=>!('trace' in r||'events' in r||'files' in r||'prompt' in r)));
  const groups=calc.stages(data);
  const totals=app=>calc.trend(groups,app,'',true).map(x=>Math.round(x.score*10));
  assert.deepEqual(totals('dating'),[59,53,46,20,66,33]);
  assert.deepEqual(totals('kiosk'),[40,39,43,54,29,9]);
  const c=calc.compare(groups[3],groups[4],'kiosk');
  assert.deepEqual([c.gain,c.pairs,c.wins,c.tied,c.losses],[-2.5,10,0,6,4]);
  assert.equal(calc.compare(groups[3],groups[4],'dating').gain,4.6);
});
test('a non-submission earns zero, an absent model stays unpaired, repeats do not overweight a model',()=>{
  const groups=calc.stages(personal([run('a',9),run('a',3),run('b',null),run('a',7,100,'def'),run('c',9,300,'def')]));
  assert.equal(groups[0].apps.dating.get('b').submitted,0);
  assert.deepEqual(calc.trend(groups,'dating','',false).map(x=>x.score),[3,8]);
  assert.deepEqual(calc.trend(groups,'dating','',true).map(x=>x.score),[6,7]);
  assert.deepEqual(calc.trend(groups,'dating','c',false).map(x=>x.score),[null,9]);
  const {gain,pairs,rows}=calc.compare(...groups,'dating');
  assert.equal(gain,1);assert.equal(pairs,1);
  assert.equal(rows.length,3);assert.equal(rows.at(-1).delta,null);
});
test('Pareto dominance requires at least one strict advantage and a timed submission',()=>{
  const [g]=calc.stages(personal([run('fast',3,5),run('slow',9,90),run('equal',9,90),run('same speed',8,90),
    run('same score',3,6),run('no file',null,1),run('no timer',9,null)]));
  const names=calc.frontier(g,'dating').filter(x=>x.front).map(x=>x.model).sort();
  assert.deepEqual(names,['equal','fast','slow']);
});
test('repeat, day, settings, and revision groups retain separate identities',()=>{
  const input=[run('a',2),run('a',3),run('b',4),{...run('c',4),adaptive:false},
    {...run('b',5),started:86400001},run('a',3,200,'def'),{...run('a',4),status:'cancelled'}];
  const runs=personal(input);
  assert.equal(runs.length,6);
  assert.equal(calc.stages(runs).length,4);
  assert.equal(calc.stages(runs,true).length,5);
  assert.match(calc.csv([{model:'=formula,"quoted"'}]),/"'=formula,""quoted"""/);
});
test('benchmark summaries survive reopening without exposing worker data',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-metrics-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const b=new Benchmarks(root,async()=>({score:5,elapsedMs:910,trace:[{cost:0.1},{cost:0.2}],
    events:[{granite:{ms:3000}}],files:{'sample.py':'private'}}));
  b.start('http://127.0.0.1:8080/v1',{app:'dating',mode:'guided',seconds:30,model:'fixture'});
  await b.done;
  const [r]=personal(new Benchmarks(root).list());
  assert.equal(r.graniteMs,3000);
  assert.equal(r.cost,0.1+0.2);
  assert.equal(r.provider,'local');assert.equal(r.seconds,30);assert.ok(r.revision);
  assert.ok(!JSON.stringify(r).includes('private'));
});
