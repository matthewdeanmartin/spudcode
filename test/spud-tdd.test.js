'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {assertionFailure}=require('../src/spud/tdd');
const path='test/app.test.mjs';
const red={status:1,stdout:"not ok 1 - expected\n  location: '/work/"+path+":4:1'\n  code: 'ERR_ASSERTION'"};
const ok={status:0,stdout:'# pass 1'};
async function run(script,exec){
  const tools=await toolbox({mode:'workspace',template:'browser'});
  assert.throws(()=>new Session({tools,strategy:'tdd'}),/sandbox/);
  tools.worker={execute:exec};
  tools.schemas.push(require('../src/spud/tools').schema('run_tests','Run tests',[]));
  const execute=tools.execute.bind(tools);
  tools.execute=(name,args,signal)=>name==='run_tests'?tools.contract.check(tools.project.snapshot(),exec,signal):execute(name,args,signal);
  const model={connect:async()=>'fixture',chat:async messages=>{
    assert.match(messages[0].content,/failing assertion/);
    if(!script.length)return {message:{content:'Done'}};
    const edit=script.shift();
    const name=edit?.[2]||(edit?'write_file':'run_tests');
    const args=edit?{path:edit[0],content:edit[1]}:{};
    return {message:{tool_calls:[{id:String(script.length),type:'function',function:{name,arguments:JSON.stringify(args)}}]}};
  }};
  const events=[];
  const session=new Session({tools,model,strategy:'tdd',inspect:true,sink:e=>events.push(e)});
  const result=await session.run('Improve it');
  return {result,events,project:tools.project};
}
test('syntax, setup and unrelated failures are not assertions',()=>{
  const js={stack:'javascript',test:path};
  for(const invalid of [{status:2},{status:1,stdout:'SyntaxError'},{...red,error:'timeout'},
    {status:1,stdout:red.stdout.replace(path,'test/other.test.mjs')}])assert.equal(assertionFailure(js,invalid),false);
  const py={stack:'python',test:'tests/test_cli.py'};
  assert.equal(assertionFailure(py,{status:1,stdout:'FAILED tests/test_cli.py::test_v - TypeError: bad'}),false);
  assert.equal(assertionFailure(py,{status:1,stdout:'FAILED tests/test_cli.py::test_v - assert 2 == 3'}),true);
});
test('TDD blocks premature writes and does not deliver a passing test without a red',async()=>{
  const r=await run([['src/app.mjs','early'],[path,'passthrough'],['src/app.mjs','late']],async()=>ok);
  assert.equal(r.result.reason,'failed_check');
  assert.equal(r.events.filter(e=>e.kind==='tool'&&!e.ok).length,2);
  assert.match(r.project.read('src/app.mjs'),/export/);
});
test('a missing import can be stubbed and a second cycle requires fresh red evidence',async()=>{
  const source='src/app.mjs';
  const r=await run([[path,'one'],[source,'stub'],[source,'one'],null,[path,'two'],[source,'two'],null],
    async({project:p})=>p[source]===p[path]?ok:p[source].includes('export')?{status:1,stderr:'ERR_MODULE_NOT_FOUND'}:red);
  assert.equal(r.result.reason,'answered');
  assert.deepEqual(r.events.filter(e=>['green','setup','refactor'].includes(e.stage)).map(e=>e.stage),
    ['setup','green','refactor','green','refactor']);
  assert.equal(r.project.read(source),'two');
});
test('editing the test to force a pass cannot bypass the green phase',async()=>{
  const r=await run([[path,'fail'],[path,'weakened']],async({project})=>project[path]==='fail'?red:ok);
  assert.equal(r.result.reason,'failed_check');
});

test('a nested TAP assertion counts, a zero-exit suite setup failure does not',()=>{
  const {testReport}=require('../src/spud/workflow');
  const js={stack:'javascript',test:path};
  assert.equal(assertionFailure(js,{status:1,stdout:red.stdout.replace(/^/gm,'    ')}),true);
  const run={status:0,stdout:[
    'not ok 1 - example',"  type: 'suite'","  location: '/tmp/check-Zx9/test/app.test.mjs:13:1'",
    "  error: 'hook is not defined'","  name: 'ReferenceError'",'  ...','# tests 0','# pass 0'
  ].join('\n')};
  assert.equal(assertionFailure(js,run),false);
  const report=testReport('javascript',run);
  assert.equal(report.ok,false);
  assert.match(report.text,/test\/app.test.mjs:13:1.*ReferenceError.*hook is not defined/);
  assert.doesNotMatch(report.text,/check-Zx9/);
  assert.equal(testReport('javascript',{status:0,stdout:'not ok 1 - future # TODO\n# pass 1'}).ok,true);
});

test('a repaired test must distinguish the original implementation from the current one',async()=>{
  for(const discriminates of [true,false]){
    const source='src/app.mjs';
    const r=await run([[path,'wrong expectation'],[source,'implementation'],[path,'corrected'],null],
      async({project:p})=>p[path]==='wrong expectation'||(discriminates&&p[source]!=='implementation')?red:ok);
    assert.equal(r.result.reason,discriminates?'answered':'failed_check');
    assert.equal(r.project.read(source),'implementation');
  }
});

test('the model can recover its held draft after proving red, including through import setup',async()=>{
  const source='src/app.mjs';
  const r=await run([[source,'solution'],[path,'behavior'],[source,'stub'],[source,undefined,'apply_draft'],null],
    async({project:p})=>p[source]==='solution'?ok:p[source]==='stub'?red:{status:1,stderr:'ERR_MODULE_NOT_FOUND'});
  assert.equal(r.project.read(source),'solution');
  assert.equal(r.result.reason,'answered');
  assert.ok(r.events.some(e=>e.kind==='tool'&&e.name==='apply_draft'&&e.changed));
});
test('the same failure across changed versions produces a targeted recommendation',()=>{
  const {FailureTracker}=require('../src/spud/recovery');
  const f=new FailureTracker();
  assert.equal(f.hint('tests','/tmp/check-A/app:42 TypeError: missing value','a'),'');
  assert.equal(f.hint('tests','/tmp/check-B/app:21 TypeError: missing value','a'),'');
  assert.match(f.hint('tests','/tmp/check-C/app:10 TypeError: missing value','b'),/Same failure/);
  assert.equal(f.hint('tests','/tmp/check-C/app:10 TypeError: another problem','c'),'');
});
