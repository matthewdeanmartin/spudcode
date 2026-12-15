'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {Progress} = require('../src/governor/progress');
const {pinFetch,toolEnvironment} = require('../src/security/runtime');
const {benchmarkEnv,runOne} = require('../bench/harness');
const {TDDStateMachine} = require('../src/session/tdd_state');
const {parseOutput,runTests} = require('../src/tools/run_tests');
const {SnapshotManager} = require('../src/session/snapshot');
const {cleanStart,publish} = require('../src/session/publication');
const {replaceOnce} = require('../src/tools/edit');

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'fork-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test('offline audit runs in its own process without provider calls',()=>{
  execFileSync(process.execPath,[require.resolve('../scripts/audit-harness')],{env:toolEnvironment()});
});

test('Granite trace allows distinct checks, a long generation and a late patch',()=>{
  const p = new Progress();
  const write = {action:'Created',path:'game.py'};
  assert.equal(p.record('write_file',{},write),'changed');
  for (let i=0;i<9;i++) {
    const result = i===0 ? {error:'Exit code 127'} : {result:'OK'};
    assert.equal(p.record('bash',{command:'case '+i},result),undefined);
  }
  // The next 77 seconds have no tool event. Time alone cannot stop the turn.
  assert.equal(p.record('patch',{},{...write,action:'Edited'}),'changed');
  assert.equal(p.files.size,1);
});

test('unchanged failing checks redirect, then stop even with incidental reads',()=>{
  const p = new Progress();
  const fail = ()=>p.record('bash',{command:'check'},{error:'exit 1',result:'bad directory'});
  p.record('write_file',{},{action:'Created',path:'x'});
  assert.equal(fail(),undefined);
  assert.equal(fail(),'redirect');
  const other = ()=>p.record('bash',{command:'other'},{error:'exit 1',result:'bad directory'});
  assert.equal(other(),undefined);
  assert.equal(other(),'redirect');
  p.record('read_file',{path:'x'},{result:'text'});
  p.record('patch',{},{action:'Unchanged',error:'no change'});
  assert.equal(fail(),'stalled');
  p.record('patch',{},{action:'Edited',path:'x'});
  assert.equal(fail(),undefined);
});

test('local-only fetch rejects alternate providers and disables redirects',async()=>{
  let requests = 0;
  const fetcher = pinFetch('http://127.0.0.1:8080/v1',async (input,options)=>{
    requests++;
    assert.equal(options.redirect,'error');
  });
  await assert.rejects(fetcher('https://example.com/v1'));
  await assert.rejects(fetcher('http://127.0.0.1:9090/v1'));
  await fetcher('http://127.0.0.1:8080/v1/models');
  assert.equal(requests,1);
});

test('benchmark environment forwards only the selected credential and shell gets none',()=>{
  const fake = {OPENAI_API_KEY:'a',OPENROUTER_API_KEY:'b',OTHER_SECRET:'c',PATH:'bin'};
  const local = benchmarkEnv({},fake);
  assert.equal(local.OPENAI_API_KEY,undefined);
  assert.equal(local.OTHER_SECRET,undefined);
  const remote = benchmarkEnv({baseUrl:'https://openrouter.ai/api/v1'},fake);
  assert.equal(remote.OPENROUTER_API_KEY,'b');
  assert.equal(remote.OPENAI_API_KEY,undefined);
  assert.deepEqual(toolEnvironment(remote),{PATH:'bin',NO_COLOR:'1'});
});

test('failed local endpoint propagates through CLI, benchmark and process exit',async t=>{
  const task = {id:'offline-error',lang:'test',prompt:'Write a file named game.py using write_file. Use Python and print the string hello world exactly once.',
    verify:()=>false};
  const result = await runOne(task,{model:'fixture',baseUrl:'http://127.0.0.1:1/v1',timeout:15});
  assert.equal(result.timedOut,false);
  assert.equal(result.stopReason,'inference_error');
  assert.equal(result.exitCode,1);
  assert.equal(result.toolCalls,0);
});

test('unrelated failure, filtered regression and missing executable cannot close a cycle',t=>{
  const state = new TDDStateMachine({workdir:temp(t)});
  state.beginCycle('target');
  const red = {failed:1,errors:0,exitCode:1,failures:[{name:'other'}]};
  assert.equal(state.confirmRed(red).ok,false);
  assert.equal(state.confirmRed({...red,exitCode:127}).ok,false);
  assert.equal(state.confirmRed({...red,failures:[{name:'suite::target'}]}).ok,true);
  const green = {passed:1,failed:0,errors:0,exitCode:0};
  assert.equal(state.advanceToGreen({...green,test_filter:'other'}).ok,false);
  assert.equal(state.advanceToGreen(green).ok,true);
  state.enterRefactor();
  assert.equal(state.completeCycle({...green,test_filter:'target'}).ok,false);
  assert.equal(state.completeCycle({...green,exitCode:1}).ok,false);
  assert.equal(state.completeCycle(green).ok,true);
});

test('modern Node test reporter and unittest stderr produce concrete results',t=>{
  const parsed = parseOutput('node-test','ℹ pass 5\nℹ fail 1\n✖ example (2.01ms)\n',1);
  assert.equal(parsed.passed,5);
  assert.equal(parsed.failures[0].name,'example');
  const workdir = temp(t);
  fs.writeFileSync(path.join(workdir,'test_demo.py'),
    'import unittest\nclass Demo(unittest.TestCase):\n    def test_one(self): self.assertTrue(True)\n');
  const result = runTests({workdir});
  assert.equal(result.framework,'unittest');
  assert.equal(result.passed,1,result.raw);
  assert.equal(result.exitCode,0);
});

test('API executes the active TDD post-write check in its own workspace',async t=>{
  const cwd = temp(t);
  const {SmallCode} = require('../src/api');
  const {getTDDState} = require('../src/session/tdd_state');
  const agent = new SmallCode({cwd});
  getTDDState({workdir:cwd}).initRequirements(['one']);
  fs.writeFileSync(path.join(cwd,'test_demo.py'),
    'import unittest\nclass Demo(unittest.TestCase):\n    def test_one(self): self.assertTrue(True)\n');
  const result = await agent._tddPostWrite('test_demo.py',{result:'created'});
  assert.match(result.result,/run_tests: 1 passed/);
});

test('file hints preserve dotted filenames and complete extensions', async()=>{
  const {retrieveContext} = require('../src/compiled/features/context_retriever');
  const files = ['src/ui.tsx','lib/main.cpp','src/util.test.js','pkg/helper.py'];
  const result = await retrieveContext('Find ExampleWidget',async()=>({content:[{text:files.join(' ')}]}));
  assert.deepEqual(result.files,files);
});

test('exact patch refuses ambiguous and stale anchors, even when overlapping',()=>{
  assert.ok(replaceOnce('aaa','aa','b').error);
  assert.ok(replaceOnce('a','missing','b').error);
  assert.ok(replaceOnce('a','','b').error);
  assert.equal(replaceOnce('hello','hello','$&$$').content,'$&$$');
});

test('publication skips unrelated staged work and commits only verified files',t=>{
  const cwd = temp(t);
  const git = (...args)=>execFileSync('git',args,{cwd,encoding:'utf8'});
  git('init','-q');
  git('config','user.name','Fixture');
  git('config','user.email','test@example.invalid');
  git('config','commit.gpgsign','false');
  git('config','core.hooksPath',path.join(cwd,'no-hooks'));
  assert.equal(cleanStart(cwd),true);
  const snap = new SnapshotManager({workdir:cwd});
  snap.begin('test');
  snap.write('target.txt',null,'test');
  assert.equal(publish(cwd,snap,'first'),true);
  fs.writeFileSync(path.join(cwd,'user.txt'),'manual');
  git('add','user.txt');
  assert.equal(cleanStart(cwd),false);
  assert.equal(publish(cwd,snap,'second'),false);
  assert.equal(git('diff','--cached','--name-only').trim(),'user.txt');
});
