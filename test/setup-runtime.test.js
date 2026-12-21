'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const runtime=require('../src/spud/local-runtime');
const {setup}=require('../src/spud/model-setup');
function temp(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-test-'));
  t.after(()=>fs.rmSync(root,{force:true,recursive:true}));return root;
}
test('launch settings are numeric and bounded, memory advice respects fit and measured quality',()=>{
  for(const item of [{port:80},{context:2},{layers:10000},{threads:'4'}])assert.throws(()=>runtime.options(item));
  const models=[{id:'a',size:2e9,ram:'3 GB'},{id:'spud-ministral-3-8b',size:5e9,ram:'8 GB'},{id:'spud-qwen3-14b',size:8e9,ram:'12 GB'}];
  assert.equal(runtime.advice(models,1e9).pick,undefined);
  assert.equal(runtime.advice(models,16e9).pick,'spud-ministral-3-8b');
  assert.equal(runtime.advice(models,16e9,'speed').pick,'a');
});
test('unverified builds never reach extraction',async t=>{
  if(!runtime.asset)return;
  const dest=temp(t);
  await assert.rejects(runtime.install(new AbortController().signal,()=>{},dest,async()=>new Response('bad')),/verification/);
  assert.equal(runtime.binary(dest),undefined);
});
test('GGUF local startup needs a valid header, preserves external servers and can stop owned servers',async t=>{
  const root=temp(t),file=path.join(root,'pear.gguf');
  fs.writeFileSync(file,'oops');
  let running=false;
  const child=new (require('node:events').EventEmitter)();
  child.kill=()=>{running=false;child.emit('close')};
  const setupApi=setup({root,detect:()=>({llama:'fake'}),scan:async()=>running?['pear.gguf']:null,
    launch:()=>{running=true;return {child}}});
  t.after(()=>setupApi.close());
  async function start(){
    setupApi.start({target:'llama',method:'local',file});
    for(let i=0;i<150&&setupApi.status().job.busy;i++)await require('node:timers/promises').setTimeout(10);
    return setupApi.status().job;
  }
  assert.match((await start()).error,/header/);
  fs.writeFileSync(file,'GGUF');
  const r=await start();assert.equal(r.ready.id,'pear.gguf');
  assert.throws(()=>setupApi.shutdown('http://127.0.0.1:18800/v1'));
  setupApi.shutdown(r.ready.endpoint);assert.equal(running,false);
});
