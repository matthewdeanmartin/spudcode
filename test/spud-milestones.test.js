'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {measure,totals}=require('../ui/milestones');
const attempt=(events,extra={})=>measure({events:events.map((e,i)=>({at:50+i*100,seq:i+8,...e})),...extra});
const edit=target=>({kind:'change',target});
const check=(gate,ok)=>({kind:'check',gate,ok});
test('chat code, rejected tools and unchanged files do not count as edits',()=>{
  const r=attempt([{kind:'response',message:{content:'~~~'.replaceAll('~','\x60')+'py\nprint(1)\n'}},
    {kind:'tool',name:'write_file',ok:false},{kind:'skipped',name:'read_file'},
    {kind:'tool',name:'patch',ok:true,changed:false},edit('tests/test_cli.py'),check('tests',true)]);
  assert.deepEqual(Object.keys(r.first),['reply','code','call']);
  assert.equal(r.failedCalls,1);
  assert.equal(r.complete,false);
});
test('first successful request, read and source each retain their own event',()=>{
  const r=attempt([{kind:'request',name:'read_file',id:1},{kind:'tool',id:1,name:'read_file',ok:true},
    edit('src/store.mjs'),edit('src/app.mjs'),check('smoke',true),check('tests',true)]);
  assert.deepEqual(r.first.call,{seq:8,ms:0});
  assert.equal(r.first.read.seq,9);
  assert.equal(r.first.edit.ms,200);
  assert.equal(r.first.test,undefined);
});
test('repair needs an intervening source change and success on the same gate',()=>{
  const events=[edit('main.py'),check('syntax',false),edit('tests/test_app.py'),check('tests',true),check('syntax',true)];
  assert.equal(attempt(events).first.repair,undefined);
  assert.equal(attempt(events).first.testRepair.ms,400);
  assert.equal(attempt([...events,edit('app.py'),check('syntax',true)]).first.repair,undefined);
  const r=attempt([...events,check('syntax',false),edit('app.py'),check('syntax',true)],{score:2});
  assert.equal(r.first.repair.ms,700);
  assert.equal(r.first.green.ms,300);
  assert.equal(r.complete,false);
});
test('actual build results and partial pytest successes are distinct from full success',()=>{
  const command=command=>({kind:'execution',input:{command}});
  const result=(status,stdout)=>({kind:'result',output:{status,stdout}});
  const r=attempt([edit('app.py'),edit('tests/test_cli.py'),command('python3 -m compileall -q main.py app.py tests'),result(0,''),
    command('python3 -B -m pytest -q --tb=short tests'),result(1,'1 failed, 2 passed')]);
  assert.equal(r.first.syntax.ms,300);
  assert.equal(r.first.test.ms,500);
  assert.equal(r.first.green,undefined);
  assert.equal(attempt([edit('app.py'),command('echo pass'),result(0,'')]).first.syntax,undefined);
});
test('completion rates include misses and keep unknown costs unknown',()=>{
  const pass=attempt([],{score:9,cost:0.5,elapsedMs:900000});
  const miss=attempt([],{score:null,cost:0,elapsedMs:900000});
  const summary=totals([pass,miss]);
  assert.equal(summary.completed,1);
  assert.equal(summary.perDollar,2);
  assert.equal(summary.perHour,2);
  assert.equal(totals([pass,attempt([])]).perDollar,null);
});
test('completion measures start after full verification and exclude its triggering tool',()=>{
  const events=[edit('app.py'),check('smoke',true),{...check('examples',true),independent:true},
    {kind:'request',id:1,name:'run_tests'},{...check('tests',true),turn:4,id:1},
    {kind:'tool',id:1,name:'run_tests',ok:true},{kind:'usage',input:45,output:6},
    {kind:'tool',id:2,name:'bash',ok:true},edit('tests/test_app.py'),
    {kind:'test_count_drop'},{kind:'stop',reason:'turn_budget'}];
  const {finish}=attempt(events,{score:9});
  assert.equal(finish.verified.turn,4);
  assert.equal(finish.lastEdit.ms,800);
  assert.deepEqual(finish.after,{ms:600,tools:1,turns:1,input:45,output:6});
  assert.equal(finish.drops,1);
  assert.equal(finish.answered,false);
  assert.equal(finish.perfectAtLimit,true);
  const complete=attempt([...events.slice(0,6),{kind:'usage',input:7},{kind:'answer',text:'done'}]);
  assert.equal(complete.finish.after.output,null);
  assert.equal(complete.finish.answered,true);
});
