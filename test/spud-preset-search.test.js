'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Presets,defaults,bundled}=require('../src/spud/tuning');
const {Benchmarks}=require('../src/spud/benchmarks');
const {TuningJob}=require('../src/spud/tuning-job');
const search=require('../src/spud/search');
const temp=t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-preset-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
};
const local={id:'new-model',endpoint:'http://127.0.0.1:18800/v1'};
const approved={minutes:5,usd:0,approved:true,count:5,goal:'quality'};
test('exact preferences are local to an endpoint, keep immutable revisions and allow rollback',t=>{
  const file=path.join(temp(t),'tuning.json'),p=new Presets(file);
  const profile={...defaults(),scope:'harness',name:'Mine',editingMode:'whole-files'};
  const id=p.change('save',{profile});
  p.change('exact',{id,scope:'harness'},local.id,'local',local.endpoint);
  p.change('save',{id,profile:{...profile,editingMode:'tools'}});
  const b=new Presets(file);
  assert.equal(b.recommend(local.id,'local',local.endpoint).version,2);
  assert.equal(b.recommend(local.id,'local','other'),undefined);
  assert.throws(()=>b.change('save',{id,profile:{...profile,version:1}}));
  b.change('restore',{id,version:1});
  assert.equal(b.find(id).version,3);
  assert.equal(b.find(id).editingMode,'whole-files');
  assert.equal(b.recommend(bundled[0].model,'local'),undefined);
  assert.equal(b.recommend(bundled[0].model,'openrouter').origin,'bundled');
  assert.throws(()=>b.change('delete',{id:bundled[0].id}));
});
test('both limits and consent are mandatory',()=>{
  for(const patch of [{approved:false},{usd:undefined},{minutes:0},{minutes:Infinity},{usd:1}])
    assert.throws(()=>search.authorize({...approved,...patch},false));
  assert.throws(()=>search.authorize(approved,true));
  assert.throws(()=>search.pricing({}));
  const fractional=search.pricing({context_length:1048576,pricing:{prompt:'0.000000042',completion:'1.2e-7'}});
  assert.deepEqual(fractional.limits.provider.max_price,{prompt:0.042,completion:0.12,request:0});
});
test('full response reserved before dispatch, missing cost stops all further requests',async()=>{
  const price=search.pricing({context_length:1000,pricing:{prompt:'0.000001',completion:'0.000002'}});
  assert.deepEqual(price.limits.provider.max_price,{prompt:1,completion:2,request:0});
  const j={spent:0,until:Date.now()+10000,limit:0.001},signal=new AbortController().signal;
  let sent=0;
  const c=search.guard({chat:async()=>{sent++;return {}}},j,price,signal,()=>{});
  await assert.rejects(c.chat([],[],signal),/Insufficient/);
  assert.equal(sent,0);
  j.limit=1;j.block='';
  await assert.rejects(c.chat([],[],signal),/verified/);
  assert.equal(j.spent,price.reserve);
  await assert.rejects(c.chat([],[],signal));
  assert.equal(sent,1);
});
test('search visits unique configurations and keeps validation separate on text-only models',()=>{
  const j={tools:false,cells:search.seeds(false),count:20,rows:[],goal:'quality'};
  for(let t;(t=search.next(j));)j.rows.push({...t,valid:true,score:t.i?6:3,seconds:1});
  assert.equal(j.rows.length,44);
  assert.equal(new Set(j.cells.map(c=>JSON.stringify(c))).size,20);
  assert.ok(j.cells.every(c=>c.editingMode==='whole-files'));
  assert.equal(search.rank(j,'validation').length,2);
  assert.ok(j.rows.slice(-4).every(r=>['reader','dating'].includes(r.app)));
});
test('offline run persists benchmark records and recommends only after a holdout win',async t=>{
  const root=temp(t);
  const bench=new Benchmarks(root,async(c,s,app,o)=>({score:o.editingMode==='whole-files'?9:5,elapsedMs:100,stopReason:'verified'}));
  const opt=new TuningJob(bench);
  opt.start(local,approved);
  await opt.done;
  const status=new TuningJob(bench).status(local);
  assert.equal(status.state,'finished',status.message);
  assert.equal(status.winner,1);
  assert.equal(bench.list().length,14);
  assert.equal(status.validation[0].points,18);
});
test('pause cancels the pending attempt and a restart requires new authorization',async t=>{
  const root=temp(t);
  const bench=new Benchmarks(root,async(c,s,app,o)=>new Promise(resolve=>o.signal.addEventListener('abort',resolve)));
  const opt=new TuningJob(bench);
  opt.start(local,approved);opt.pause();await opt.done;
  const again=new TuningJob(bench),j=again.status(local);
  assert.equal(j.state,'paused');
  assert.equal(j.rows.length,0);
  assert.throws(()=>again.start(local,{...approved,resume:j.id,approved:false}));
  bench.runner=async()=>({score:7,elapsedMs:50});
  again.start(local,{...approved,resume:j.id});await again.done;
  assert.equal(again.status(local).winner,undefined);
  assert.equal(again.status(local).approvals.length,2);
});

test('mock OpenRouter accepts a single guarded request and refuses a second above budget',async t=>{
  const {Router}=require('../src/spud/router');
  const calls=[];
  const router=new Router({key:'fixture-secret'},async(url,opts)=>{
    if(url.endsWith('/models'))return {ok:true,json:async()=>({data:[{
      id:'fake/text',context_length:1000,pricing:{prompt:'0.000001',completion:'0.000002'},supported_parameters:['temperature','top_p']
    }]})};
    calls.push(JSON.parse(opts.body));
    return {ok:true,status:200,json:async()=>({usage:{cost:0.001},choices:[{message:{content:'done'}}]})};
  });
  const model=router.client('fake/text');
  const bench=new Benchmarks(temp(t),async(c,s,app,o)=>{
    assert.equal(o.editingMode,'whole-files');
    await c.chat([],[],o.signal,o.profile.sampling);
    return {score:9,elapsedMs:10};
  });
  const opt=new TuningJob(bench,router);
  opt.start(model,{...approved,usd:0.0035});
  await opt.done;
  const j=opt.status(model);
  assert.equal(j.state,'paused',j.message);
  assert.equal(j.spent,0.001);
  assert.equal(calls.length,1);
  assert.equal(calls[0].provider.max_price.completion,2);
  assert.equal(calls[0].max_tokens,1000);
  assert.equal(calls[0].tools,undefined);
});
test('winning parameters survive save and load with sampling explicitly enabled',t=>{
  const file=path.join(temp(t),'presets.json');
  const p=new Presets(file);
  const profile=search.profile(search.seeds(true)[3],3);
  const id=p.change('save',{profile},'model','local','endpoint',{job:'demo'});
  const restored=new Presets(file).find(id);
  assert.equal(restored.origin,'tuned');
  assert.deepEqual(restored.sampling,{temperature:0.6,top_p:0.9});
});
