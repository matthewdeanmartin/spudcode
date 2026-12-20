'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {EventEmitter}=require('node:events');
const {createHash}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const {setup}=require('../src/spud/model-setup');
const picks=require('../src/spud/model-picks');
test('settings detects a custom llama-server outside PATH and rejects relative overrides',t=>{
  const prior=process.env.SPUD_LLAMA_SERVER;
  t.after(()=>{
    if(prior===undefined)delete process.env.SPUD_LLAMA_SERVER;
    else process.env.SPUD_LLAMA_SERVER=prior;
  });
  const installer=setup();
  process.env.SPUD_LLAMA_SERVER=process.execPath;
  assert.equal(installer.status().tools.llama,true);
  process.env.SPUD_LLAMA_SERVER='relative';
  assert.equal(installer.status().tools.llama,false);
});
const entry=file=>({file,size:4,sha256:createHash('sha256').update('GGUF').digest('hex')});
function fixture(t,extra={},files=[entry('a.gguf')]){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-test-'));
  const calls=[];
  const api=setup({root,catalog:[{id:'pear',repo:'org/pear',revision:'abc',files}],
    detect:()=>({curl:'curl',python:'python',powershell:'pwsh',ollama:'ollama',llama:'llama-server'}),
    scan:async()=>['other','pear:latest'],launch:()=>{throw Error('Unexpected launch')},
    execute:async(cmd,args,dir)=>{
      calls.push([cmd,args]);
      if(cmd==='curl')fs.writeFileSync(args.at(-2),'GGUF');
      if(args[0]==='download')fs.writeFileSync(path.join(dir,args[2]),'GGUF');
      if(cmd==='pwsh')fs.writeFileSync(path.join(dir,'a.gguf.part'),'GGUF');
      if(cmd==='ollama')assert.equal(fs.readFileSync(path.join(dir,'Modelfile'),'utf8'),'FROM ./a.gguf\n');
    },...extra});
  t.after(()=>{api.close();fs.rmSync(root,{recursive:true,force:true})});
  async function finish(){
    for(let i=0;i<400&&api.status().job.busy;i++)await delay(10);
    assert.equal(api.status().job.busy,false);
    return api.status().job;
  }
  const start=(method='curl',target='file')=>api.start({method,target,id:'pear'});
  return {api,start,finish,calls};
}
test('picks are available exact IDs and leave other models in discovery order',()=>{
  const ids=['custom','mistralai/mistral-5-nano','qwen/qwen4-35b-a3b:free'];
  assert.deepEqual(picks(ids).map(p=>p.id),['mistralai/mistral-5-nano']);
  assert.equal(ids[0],'custom');
});
test('setup restricts model, command and runtime and serializes installs',async t=>{
  const {api,start,finish,calls}=fixture(t);
  assert.throws(()=>api.start({id:'../file',method:'curl',target:'file'}));
  assert.throws(()=>start('shell'));
  assert.throws(()=>start('curl','custom'));
  start();
  assert.throws(()=>start(),/already/);
  assert.ok((await finish()).file);
  start('curl','ollama');
  assert.equal((await finish()).ready.id,'pear:latest');
  assert.deepEqual(calls.map(c=>c[0]),['curl','ollama']);
  assert.equal(calls[0][1].at(-1),'https://huggingface.co/org/pear/resolve/abc/a.gguf');
});
test('Python installs hf in a venv, downloads every pinned shard, llama serves the first',async t=>{
  const child=new EventEmitter();
  let running=false,stops=0;
  child.kill=()=>stops++;
  const {start,finish,calls,api}=fixture(t,{
    scan:async()=>running?['a.gguf']:null,
    launch:(target,file)=>{assert.equal(target,'llama');assert.equal(path.basename(file),'a.gguf');running=true;return {child}}
  },[entry('a.gguf'),entry('b.gguf')]);
  assert.throws(()=>start('hf','ollama'),/split/);
  start('hf','llama');
  assert.equal((await finish()).ready.id,'a.gguf');
  assert.equal(calls[0][1][1],'venv');
  assert.equal(calls[1][1][1],'pip');
  assert.deepEqual(calls.slice(2).map(c=>c[1].slice(2,5)),[['a.gguf','--revision','abc'],['b.gguf','--revision','abc']]);
  api.close();assert.equal(stops,1);
});
test('PowerShell verifies locally and leaves another llama server alone',async t=>{
  const {start,finish,calls}=fixture(t);
  start('powershell','llama');
  const job=await finish();
  assert.match(job.error,/8080/);
  assert.ok(job.file);
  assert.match(calls[0][1].at(-1),/Invoke-WebRequest/);
});
test('same-size corruption blocks registration and cancellation stops work',async t=>{
  const bad=fixture(t,{execute:async(cmd,args)=>fs.writeFileSync(args.at(-2),'oops')});
  bad.start('curl','ollama');
  assert.match((await bad.finish()).error,/verification/);
  const slow=fixture(t,{execute:async(cmd,args,dir,signal)=>delay(30000,null,{signal})});
  slow.start();slow.api.stop();
  assert.match((await slow.finish()).error,/stopped/);
});
