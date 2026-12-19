'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {init,next,profile}=require('../bench/office/web/reason-menu');
const {assess,record}=require('../bench/office/web/reason-menu-results');
const {adapter}=require('../src/spud/router');
const {trial}=require('../bench/office/web/run');
const {find}=require('../bench/office/web/catalog');
const fixture=(mandatory=false)=>({id:'example/unknown',supported_parameters:['tools','reasoning'],reasoning:{mandatory}});
test('vary only supported controls and honor mandatory reasoning',()=>{
  const j=init(fixture(true));
  assert.equal(j.cells.length,6);
  assert.ok(j.cells.every(c=>c.effort!=='none'));
  assert.deepEqual(init({...fixture(),supported_parameters:[]}).cells,[{toolMenu:'standard',effort:'default'}]);
  assert.equal(init({...fixture(),reasoning:{supported_efforts:['none']}}).cells.length,4);
});
test('compact website menu and effort reach the request without changing sampling or the limit',async()=>{
  const j=init(fixture());
  const i=j.cells.findIndex(c=>c.toolMenu==='compact'&&c.effort==='low');
  const p=profile(j,i),payloads=[];
  const model=adapter(j.model,'fake-secret',async(url,opt)=>{
    payloads.push(JSON.parse(opt.body));
    return {ok:true,status:200,json:async()=>({choices:[{message:{content:'done'},finish_reason:'stop'}],
      usage:{completion_tokens:55,completion_tokens_details:{reasoning_tokens:51}}})};
  },{max_tokens:4096});
  const r=await trial(find('office-privacy'),model,{website:async()=>{}},{profile:p,editingMode:p.editingMode});
  assert.ok(payloads.length);
  for(const call of payloads){
    assert.equal(call.temperature,0.2);assert.equal(call.max_tokens,4096);
    assert.deepEqual(call.reasoning,{effort:'low'});
    assert.deepEqual(call.tools.map(t=>t.function.name),['read_file','write_file','run_tests']);
  }
  assert.equal(record(r).other,payloads.length*4);
  assert.equal(record({...r,trace:[{tokens:4}]}).reasoning,null);
});
test('held-out gains require a complete baseline and no failed confirmation',()=>{
  const j=init(fixture());
  for(let t;(t=next(j));){
    j.rows.push({...t,valid:true,seconds:5,cost:0.001,priced:true,score:t.i===1?9:6});
  }
  j.finished=true;
  assert.equal(j.rows.length,17);
  assert.equal(assess(j).result,'accuracy');
  j.rows.at(-1).score=7;
  assert.equal(assess(j).result,'failed repeat');
  j.rows[0].valid=false;
  assert.equal(assess(j).result,'incomplete');
});

