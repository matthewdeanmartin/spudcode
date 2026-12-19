'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {adapter}=require('../bench/router');

test('double potato schedules two controls and twenty candidates once per challenge',()=>{
  const {schedule,chooseModels}=require('../bench/router');
  const {controls,models}=require('../bench/double-potato.json');
  assert.deepEqual(controls,['anthropic/claude-haiku-5.5','openai/gpt-6-luna']);
  assert.equal(models.length,20);
  const jobs=['suite','shells','hunt'].flatMap(group=>schedule(group,chooseModels(group,['--double-potato'])).queue);
  assert.equal(jobs.length,308);
  assert.equal(new Set(jobs.map(j=>j.id+' '+j.app)).size,308);
  for(const id of [...controls,...models])assert.equal(jobs.filter(j=>j.id===id).length,14);
  assert.equal(chooseModels('suite',['--all']).length,10);
  assert.throws(()=>chooseModels('suite',[models[0],models[0]]));
  assert.throws(()=>chooseModels('suite',['--double-potato','--all']));
});

test('real model entry points skip CI before looking for config',()=>{
  for(const [file,flag] of [['bench/router.js','CI'],['test/e2e_smoke.js','GITHUB_ACTIONS']]){
    const env={...process.env,[flag]:'true'};
    delete env.NODE_TEST_CONTEXT;
    assert.match(execFileSync(process.execPath,[file],{env,encoding:'utf8'}),/Skipped/);
  }
});
test('only the fixed OpenRouter endpoint receives authorization',async()=>{
  const model=adapter('demo','fake-test-value',async(url,opt)=>{
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(opt.redirect,'error');
    assert.equal(opt.headers.Authorization,'Bearer fake-test-value');
    assert.deepEqual(JSON.parse(opt.body),{model:'demo',messages:[],tools:[{}],stream:false});
    return {ok:false,status:401,json:async()=>({error:{message:'fake-test-value',code:401}})};
  });
  await assert.rejects(model.chat([],[{}]),/^Error: OpenRouter failure 401 code 401$/);
  assert.doesNotMatch(JSON.stringify(model.trace),/fake-test-value/);
});

const {Router,config}=require('../src/spud/router');
test('cloud opt-in switches models without exposing credentials or accepting a stale local submit',async t=>{
  const key='unique-fixture-value';
  assert.deepEqual(config({CI:'1',OPENROUTER:key}),{disabled:true});
  const settings=config({OPENROUTER:key,SPUD_OPENROUTER_MODEL:'org/test'});
  const router=new Router(settings,async(url,opt)=>{
    if(url.endsWith('/models')){
      assert.equal(opt.headers,undefined);
      return {ok:true,json:async()=>({data:[{id:'org/test',supported_parameters:['tools']},{id:'chat'}]})};
    }
    assert.equal(opt.headers.Authorization,'Bearer '+key);
    return {ok:true,status:200,json:async()=>({choices:[{message:{content:'ok'}}],usage:{completion_tokens:1}})};
  });
  const tools=await require('../src/spud/tools').toolbox({mode:'workspace'});
  const app=await require('../src/spud/web').listen({model:{id:'fixture'},mode:'workspace',tools,router});
  t.after(()=>app.close());
  const {post}=await require('./helpers/spud-web-client')(app.url);
  const status=async()=>await (await post('state')).json();
  assert.equal((await status()).provider,'local');
  assert.deepEqual((await (await post('router-models')).json()).ids,['org/test']);
  assert.deepEqual((await (await post('provider-models',{provider:'openrouter',editingMode:'whole-files'})).json()).ids,['chat','org/test']);
  await assert.rejects(router.client('chat').connect(new AbortController().signal),/tool-capable/);
  assert.equal(await router.client('chat').connect(new AbortController().signal,'whole-files'),'chat');
  assert.equal((await post('provider',{provider:'openrouter',id:'org/test'})).status,200);
  assert.equal((await post('run',{task:'stale'})).status,400);
  assert.equal((await post('run',{task:'hi',provider:'openrouter',selected:'org/test'})).status,202);
  const events=await (await post('transcript')).json();
  assert.equal(events.events.at(-1).reason,'answered');
  assert.ok(!JSON.stringify([await status(),events,router]).includes(key));
});

test('Granite projection replaces only model time and withholds estimates for incomplete usage',()=>{
  const {Projection}=require('../src/spud/projection');
  const g=new Projection(undefined,0);
  g.add(1892,18000);
  assert.equal(g.snapshot(21714).ms,377034);
  g.add(undefined,100);
  assert.equal(g.snapshot(21814).missing,true);
  assert.throws(()=>new Projection(0));
  const other=new Projection(10,0);
  other.add(200,500);other.add(300,500);
  const granite=other.snapshot(4000);
  assert.equal(granite.ms,53000);
  const md=require('../ui/replay').report({events:[{kind:'stop',reason:'answered',at:0,granite}]});
  assert.match(md,/Granite estimate 53.0 s end to end/);
});

test('dotenv looks up known names without loading a whole file into process.env',t=>{
  const fs=require('node:fs'),path=require('node:path');
  const parent=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'spud-env-'));
  t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
  const root=path.join(parent,'repo');fs.mkdirSync(root);
  fs.writeFileSync(path.join(parent,'.env'),'OPENROUTER=outer-value\nSPUD_OPENROUTER_MODEL=org/test\n');
  assert.equal(config({},root).source,'../.env');
  fs.writeFileSync(path.join(root,'.env'),'OPENROUTER_API_KEY=inner-value\nSPUD_TEST_UNUSED=abc\n');
  assert.equal(config({},root).key,'inner-value');
  assert.equal(config({OPENROUTER:'env-value'},root).key,'env-value');
  assert.equal(config({},root).model,'org/test');
  assert.equal(process.env.SPUD_TEST_UNUSED,undefined);
});
