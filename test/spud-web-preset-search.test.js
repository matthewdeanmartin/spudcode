'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {init,panel,next,profile,ranked}=require('../bench/office/web/preset-search');
const {catalog}=require('../bench/office/web/catalog');
function play(j,points){
  for(let t;(t=next(j));){
    const score=points(t);
    j.rows.push({...t,seconds:1,score,valid:score!=null});
  }
  return j;
}
test('panel uses four existing browser sites, two of them withheld',()=>{
  assert.equal(new Set(panel.models).size,20);
  const apps=new Set([...panel.search,...panel.validation]);
  assert.equal(apps.size,4);
  for(const app of apps)assert.equal(catalog.find(r=>r.id===app).target,'site');
});
test('a perfect incumbent needs two hardest passes before an early exit',()=>{
  const j=play(init('demo',true),()=>9);
  assert.equal(j.rows.length,13);
  assert.equal(j.rows.filter(t=>t.app==='office-stock-cart'&&t.score===9).length,2);
  assert.equal(ranked(j,'validation')[0].points,18);
});
test('a perfect challenger gets a baseline comparison even on early exit',()=>{
  const j=play(init('demo',true),t=>t.i===1?9:5);
  assert.equal(j.rows.length,15);
  assert.equal(ranked(j,'validation').length,2);
  assert.equal(ranked(j,'validation')[0].i,1);
});
test('a failed confirmation does not stop tuning or overweight the validation score',()=>{
  const j=play(init('demo',true),t=>t.phase==='confirmation'?5:9);
  assert.ok(j.cells.length>5&&j.rows.length<=24);
  assert.equal(ranked(j,'validation')[0].points,18);
});
test('trial domain avoids inert shell and cadence choices, including for text-only models',()=>{
  for(const tools of [true,false]){
    const j=play(init('demo',tools),t=>t.i===2?null:6);
    assert.equal(j.rows.length,24);
    assert.equal(new Set(j.cells.map(c=>JSON.stringify(c))).size,10);
    assert.equal(ranked(j,'search').length,9);
    for(const [i,c] of j.cells.entries()){
      const p=profile(j,i);
      assert.equal(p.shell,'tools');
      if(!tools)assert.equal(p.editingMode,'whole-files');
      assert.equal(p.every,3);
      assert.equal(p.sampling.temperature,c.temperature??undefined);
    }
  }
});

test('held-out improvements can change a preset and a perfect baseline stays put',()=>{
  const {assess}=require('../bench/office/web/preset-results');
  for(const [name,score,ship] of [
    ['tie',()=>6,false],
    ['invalid baseline',t=>t.i?9:null,false],
    ['new winner',t=>t.i===1?8:4,true],
    ['confirmed incumbent',()=>9,false]
  ]){
    const j=play(init('demo',true),score);
    assert.equal(assess({...j,finished:true}).ship,ship,name);
    assert.equal(assess(j).ship,false);
  }
});
test('the browser runner applies actual candidate settings and never needs a Docker worker',async()=>{
  const {trial}=require('../bench/office/web/run');
  const j=init('demo',false),p=profile(j,3);
  const calls=[];
  const fake={id:'demo',connect:async()=>'demo',chat:async(messages,tools,signal,sampling)=>{
    calls.push({tools,sampling});return {message:{content:'invalid'},finish:'stop'};
  }};
  const task=require('../bench/office/web/catalog').find(panel.search[0]);
  const result=await trial(task,fake,{website:async()=>{throw Error('No valid site')}},{profile:p,editingMode:p.editingMode});
  assert.equal(result.target,'site');
  assert.ok(calls.length);
  for(const call of calls){
    assert.deepEqual(call.tools,[]);
    assert.deepEqual(call.sampling,{temperature:0.6,top_p:0.9});
  }
  assert.equal(result.tuning.presetId,p.id);
});
test('a tied perfect score needs reliable savings at the same budget to beat defaults',()=>{
  const {economical}=require('../bench/office/web/preset-results');
  const stats=xs=>({rows:xs.map(seconds=>({seconds,cost:0.001})),score:36,cost:0.004,seconds:xs.reduce((a,b)=>a+b)});
  const base=stats([20,20,20,20]);
  assert.ok(economical(base,stats([10,12,11,9])));
  assert.equal(economical(base,stats([19,19,19,19])),false);
  assert.equal(economical(base,stats([1,1,20,20])),false);
  assert.equal(economical(base,{...stats([1,1,1,1]),score:35}),false);
});
test('automatic website settings apply only to matching OpenRouter sites and yield to user choices',t=>{
  const {Presets,websites,defaults}=require('../src/spud/tuning');
  const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'web-preset-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const p=new Presets(path.join(root,'preferences.json'));
  assert.ok(websites.length);
  for(const w of websites){
    assert.equal(p.recommend(w.model,'openrouter','', 'site'),w);
    assert.notEqual(p.recommend(w.model,'openrouter'),w);
    assert.notEqual(p.recommend(w.model,'local','', 'site'),w);
  }
  const id=p.change('save',{profile:{...defaults(),name:'Override',scope:'harness'}});
  p.change('exact',{id,scope:'harness'},websites[0].model,'openrouter');
  assert.equal(p.recommend(websites[0].model,'openrouter','', 'site').id,id);
});
