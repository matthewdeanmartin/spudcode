'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {PublicRoute,better}=require('../src/spud/public-route');
const {surrounded}=require('../src/spud/whole-files');
const {references}=require('../src/spud/dom-evidence');
const {rowDifference,http,diagnose}=require('../src/spud/runtime-diagnostics');
const {invariant}=require('../bench/office/web/invariants');
const {sites}=require('../bench/office/web/itsy');
const signal=new AbortController().signal;
function fixture(){
  const events=[];
  let current={js:'110'};
  const project={snapshot:()=>({...current}),replace:f=>{current=f}};
  const tools={project,evaluatePublic:async({js})=>({ok:false,cause:'first',text:'Original failure',observation:'Actual trace',checks:[...js].map(c=>({passed:c==='1'}))})};
  const route=new PublicRoute({tools,emit:(kind,d)=>events.push([kind,d.action]),delta:()=>({})});
  return {route,project,events};
}
test('public restoration requires a strictly better confirmed public snapshot',async()=>{
  const {route,project}=fixture();
  await route.check(signal);
  project.replace({js:'100'});
  assert.equal((await route.check(signal)).text,'Actual trace');
  assert.equal((await route.check(signal)).text,'Original failure');
  await route.select(signal);
  assert.equal(project.snapshot().js,'110');
  assert.equal(better([true,false],[false,true]),false);
  assert.equal(better([true,false],[true,false]),false);
  assert.equal(better([true,false],[false]),false);
});
test('reject stale, cancelled and incomparable restorations',async()=>{
  const {route,project}=fixture();
  await route.check(signal);
  project.replace({js:'101'});
  await route.check(signal);
  project.replace({js:'100'});
  await route.select(signal);
  assert.equal(project.snapshot().js,'100');
  route.history.pop();
  await assert.rejects(route.select(AbortSignal.abort()));
  assert.equal(project.snapshot().js,'100');
  route.tools.evaluatePublic=async()=>({ok:false,checks:[{passed:false,skipped:true}]});
  await route.select(signal);
  assert.equal(project.snapshot().js,'100');
});
test('file recovery requires one complete unambiguous bundle and improves public checks',async()=>{
  const names=['index.html','style.css','app.js'];
  const fence=String.fromCharCode(96).repeat(3);
  const block=names.map(n=>[n,fence,'content',fence].join('\n')).join('\n');
  assert.deepEqual(Object.keys(surrounded('Updated files\n'+block,names)),names);
  for(const text of ['Do not apply\n'+block,block+'\n'+block,'Updated\n'+block.slice(0,-1),'Updated\n'+block.replace('content','// no changes')])
    assert.equal(surrounded(text,names),undefined);
  const {route,project}=fixture();
  assert.equal(await route.candidate({js:'100'},signal),false);
  assert.equal(await route.candidate({js:'111'},signal),true);
  assert.equal(project.snapshot().js,'110');
});
test('DOM evidence uses literal document lookups and declared public rules',()=>{
  assert.deepEqual(references("document.getElementById('old');\ndocument.querySelector('#x');\nother.getElementById('y');document.querySelector(x)"),[{id:'old',line:1},{id:'x',line:2}]);
  for(const id of sites)assert.ok(invariant(id).actions.length);
  assert.equal(invariant('unknown'),undefined);
});
test('SQLite reports exact cell, column count, missing row and null',()=>{
  assert.match(rowDifference('[1]\n[null]','[1]\n[0]'),/Row 2 column 1 expected null but got 0/);
  assert.match(rowDifference('[1,2]','[1]'),/2 columns/);
  assert.match(rowDifference('[1]\n[2]','[1]'),/Row 2 missing/);
});
test('framework test diagnostics retain failure and fit existing message',async()=>{
  assert.match(http('python',{stdout:'E   assert 405 == 200',stderr:''}),/method/);
  assert.match(http('ruby',{stdout:'Expected: 200\n  Actual: 404',stderr:''}),/route/);
  assert.match(http('javascript',{stdout:'  expected: {"order":{"total":7}}\n  actual: {"order":{"total":8}}',stderr:''}),/order.total/);
  const report={ok:false,text:'x'.repeat(50)};
  const d=await diagnose({id:'bash',stack:'bash'},{},{},report,async()=>({stdout:'lib/app.sh:2 SC2154'}),signal);
  assert.equal(d.text.length,50);
  assert.equal(d.ok,false);
  assert.match(d.text,/SC2154/);
  await diagnose({id:'bash'},{},{},{ok:true},async()=>assert.fail('successful runs never invoke a linter'),signal);
});

