'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {toolbox}=require('../src/spud/tools');
const {Session}=require('../src/spud/session');
const {listen}=require('../src/spud/web');
const {demoModel}=require('../scripts/demo-project.cjs');
const {options}=require('../bin/spud');
const {testReport}=require('../src/spud/workflow');
test('template selection is explicit and does not grant execution',async()=>{
  assert.equal(options(['--template','hono']).stack,'javascript');
  assert.throws(()=>options(['--stack','ruby','--template','hono']));
  await assert.rejects(toolbox({template:'bash',mode:'draft'}));
  await assert.rejects(toolbox({template:'bash',mode:'workspace',starter:true}));
  const tools=await toolbox({template:'bash',mode:'workspace'});
  assert.equal(tools.stack,'bash');
  assert.match(tools.brief,/lib\/app.sh/);
  await assert.rejects(tools.execute('run_gate',{gate:'syntax'}));
  assert.equal(testReport('javascript',{status:0,stdout:'# Subtest: test/empty.test.mjs\n# pass 1'}).ok,false);
});
test('browser picker previews layouts and cannot overwrite a project',async t=>{
  const tools=await toolbox({mode:'workspace'});
  const app=await listen({mode:'workspace',tools,model:demoModel()});
  t.after(()=>app.close());
  const {origin,hash}=new URL(app.url);
  const exchange=()=>fetch(origin+'/bootstrap',{method:'POST',headers:{origin,authorization:'Bearer '+hash.slice(1),'content-type':'application/json'},body:'{}'});
  const response=await exchange();
  const {prefix}=await response.json();
  const cookie=response.headers.get('set-cookie').split(';')[0];
  const api=(key,body={})=>fetch(origin+prefix+key,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await (await api('templates')).json()).items.length,8);
  assert.equal((await api('template',{id:'../../test'})).status,400);
  assert.equal((await api('template',{id:'flask'})).status,200);
  assert.equal((await api('template',{id:'bash'})).status,409);
  assert.equal((await api('check')).status,400);
  assert.equal((await (await api('state')).json()).stack,'python');
});
test('template gates can branch into test repair and recheck edits at the turn cap',async()=>{
  const tools=await toolbox({mode:'workspace',template:'browser'});
  tools.worker={execute:async({project,command})=>command.startsWith('grep')?{status:0}:
    {status:project['src/app.mjs'].includes('Welcome')?0:1,stdout:'# pass 1',stderr:''}};
  const events=[];
  const session=new Session({model:demoModel(),tools,sink:e=>events.push(e),maxTurns:2});
  const outcome=await session.run('walk through');
  assert.equal(outcome.reason,'turn_budget');
  assert.equal(outcome.verification.ok,true);
  assert.ok(events.some(e=>e.stage==='tests'));
  session.restore();
  assert.match(tools.project.read('src/app.mjs'),/export \{\}/);
});

test('readiness is distinct from delivery, including a test-only edit',async()=>{
  const {contractFor,filesFor}=require('../src/spud/catalog');
  const contract=contractFor('python-cli'),files=filesFor('python-cli');
  const execute=async()=>({status:0,stdout:'1 passed'});
  assert.equal((await contract.check(files,execute,undefined,'health')).ok,true);
  for(const candidate of [files,{...files,'README.md':'notes'},{...files,'tests/test_cli.py':'assert True'}]){
    const r=await contract.check(candidate,execute);
    assert.equal(r.ok,false);
    assert.equal(r.gate,'scaffold');
  }
  assert.equal((await contract.check({...files,'app.py':'print(123)'},execute)).gate,'smoke');
  const tools=await toolbox({template:'python-cli',mode:'workspace'});
  tools.worker={execute};
  const model={connect:()=> 'fixture',chat:()=>({message:{content:'All done'}})};
  const result=await new Session({tools,model}).run('Implement a calculator');
  assert.equal(result.reason,'failed_check');
  assert.equal(result.verification.ok,false);
});
