'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Presets,defaults,group,validate,sampling}=require('../src/spud/tuning');
const {select}=require('../src/spud/shells');
const temp=t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-tuning-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return path.join(dir,'preferences.json');
};
test('match only model family and explicit size band',()=>{
  assert.equal(group('ibm-granite/granite-4.2-8b'),group('E:\\models\\granite-4.1-4B-Q4_K_M.gguf'));
  assert.equal(group('qwen/qwen3.5-9b'),group('qwen3:14b'));
  assert.notEqual(group('ministral-8b-2512'),group('mistral-8b'));
  assert.notEqual(group('granite-3b'),group('granite-4b'));
  assert.equal(group('lfm-3-1.7b'),'lfm · under 4B');
  for(const s of ['qwen3-30b-a3b','unknown-3b','granite-4.2-h-tiny','granite-4.1-Q3_K_M','qwen-8b-14b'])assert.equal(group(s),null);
});
test('explicit preference survives a restart and deletion removes it',t=>{
  const file=temp(t),a=new Presets(file);
  const id=a.change('save',{profile:{...defaults('bash,node_e'),name:'Two',sampling:{temperature:0,seed:0}}});
  assert.equal(a.match('qwen3-8b'),undefined);
  a.change('prefer',{id},'qwen3-8b');
  const b=new Presets(file);
  assert.equal(b.match('qwen3-4b').shell,'bash,node_e');
  assert.equal(b.match('qwen3-9b'),undefined);
  assert.equal(b.match('granite-4b'),undefined);
  b.change('delete',{id});
  assert.equal(new Presets(file).match('qwen3-4b'),undefined);
});
test('only safe request parameters reach the appropriate provider',async()=>{
  const values={temperature:0,top_p:0.9,top_k:23,min_p:0.2,seed:7,model:'x',messages:[]};
  assert.throws(()=>sampling({top_p:-1}));
  assert.throws(()=>validate({...defaults(),name:'bad',every:-5}));
  assert.throws(()=>select('bash,bash'));
  assert.throws(()=>select('tools,python_c'));
  assert.deepEqual(select('tools'),[]);
  assert.deepEqual(select('node_e,python_c'),['node_e','python_c']);
  assert.deepEqual(sampling(values),{temperature:0,top_p:0.9,top_k:23,min_p:0.2,seed:7});
  let sent;
  const model=require('../src/spud/router').adapter('probe','secret-not-in-response',async(_,params)=>{
    sent=JSON.parse(params.body);
    return {ok:true,status:200,json:async()=>({choices:[{message:{content:'ok'}}]})};
  });
  await model.chat([],[],new AbortController().signal,values);
  assert.deepEqual(sent,{temperature:0,top_p:0.9,model:'probe',messages:[],stream:false});
});
test('web profile reaches the next chat, matches a related model and resets on a different size',async t=>{
  let sampled;
  const model={id:'granite-8b',connect:async()=>model.id,models:async()=>['granite-4b','granite-9b'],
    chat:async(m,s,signal,p)=>{sampled=p;return {message:{content:'ok'}}}};
  const tools=await require('../src/spud/tools').toolbox({mode:'workspace'});
  const app=await require('../src/spud/web').listen({tools,model,mode:'workspace',tuningFile:temp(t)});
  t.after(()=>app.close());
  const {post}=await require('./helpers/spud-web-client')(app.url);
  const profile={...defaults('tools'),name:'Cold',sampling:{temperature:0},adaptive:false};
  const settings=await (await post('tuning',{action:'save',model:model.id,profile})).json();
  assert.ok(settings.active);
  assert.equal((await post('tuning',{action:'prefer',model:model.id,id:settings.active})).status,200);
  assert.equal((await post('select',{id:'granite-4b'})).status,200);
  assert.equal((await post('run',{task:'test'})).status,202);
  const state=await (await post('state')).json();
  assert.equal(state.profiles.active,settings.active);
  assert.equal(state.adaptive,false);
  assert.deepEqual(sampled,{temperature:0});
  assert.equal((await post('select',{id:'granite-9b'})).status,200);
  assert.equal((await (await post('state')).json()).profiles.active,undefined);
});

test('benchmark profile affects applications while the hunt keeps its assigned menu',async t=>{
  const {Benchmarks}=require('../src/spud/benchmarks');
  const b=new Benchmarks(path.dirname(temp(t)),async(client,sink,app,opts)=>({shell:opts.shell,mode:opts.mode,score:1}));
  const profile=validate({...defaults('bash,node_e'),name:'Pair'});
  for(const app of ['hunt-tools','hunt-python','shell-node','reader']){
    b.start('http://127.0.0.1:8123/v1',{model:'fake',app,profile,mode:'guided',seconds:480});
    await b.done;
    assert.equal(b.current.shell,({'hunt-tools':'tools','hunt-python':'python_c','shell-node':'node_e',reader:'bash,node_e'})[app]);
    assert.equal(b.current.status,'finished');
  }
});

test('local editing mode follows the loaded model',()=>{
  const {Presets}=require('../src/spud/tuning');
  const mode=id=>new Presets().editing(id);
  for(const id of ['spud-ministral-3-3b','C:\\models\\granite-4.1-3b-Q3_K_S.gguf','qwen2.5-coder-7b-instruct-q4_k_m.gguf','gemma-4-e4b','qwen3-14b-q4.gguf'])
    assert.equal(mode(id),'whole-files',id);
  // The first and last are measured. A3B is the active size, not the model size.
  for(const id of ['Qwen4-35B-A3B-Q4_K_M.gguf','/llama-3b-tests/big-70b.gguf','mystery','Qwen3.5-9B-Q4.gguf'])
    assert.equal(mode(id),'tools',id);
});
