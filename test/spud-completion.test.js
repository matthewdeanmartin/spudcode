'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Workflow,testReport}=require('../src/spud/workflow');
const {toolbox,schema}=require('../src/spud/tools');
const {Session}=require('../src/spud/session');

function fixture(){
  const events=[];
  const session={tools:{},emit:(kind,value)=>events.push({kind,...value}),tuning:{hints:true}};
  const flow=new Workflow(session,{required:['app.py'],independentExamples:true});
  let turn=0;
  function observe(name,result={ok:true},checked,target,pending=0){
    flow.action(name,result,target);
    return flow.review(name,result,checked,++turn,10,pending);
  }
  return {events,observe,flow};
}
test('completed summaries give test counts without interpreting source or collection failures',()=>{
  for(const [stack,stdout] of [
    ['python','1 failed, 2 passed, 1 skipped in 0.33s'],
    ['javascript','# tests 4\n# pass 2\n# fail 1\n# skipped 1'],
    ['bash','1..4\nok 1 a\nnot ok 2 b\nok 3 c\nok 4 d # skip'],
    ['ruby','4 runs, 6 assertions, 1 failures, 0 errors, 1 skips'],
    ['powershell','Tests Passed: 2, Failed: 1, Skipped: 1, Inconclusive: 0, NotRun: 0']
  ])assert.deepEqual(testReport(stack,{stdout,status:1}).tests,{total:4,passed:2,failed:1},stack);
  for(const stdout of ['2 passed, 1 error in 0.4s','2 passed in an example','1 failed, 2 deselected in 0.3s'])
    assert.equal(testReport('python',{stdout,status:1}).tests,undefined);
});
test('a test reduction is observed once and can coexist with an independent failure',()=>{
  const {events,observe}=fixture();
  observe('run_tests',{ok:false,tests:{total:4,passed:1,failed:3}});
  observe('run_gate',{gate:'examples',ok:false,text:'wrong output'});
  observe('write_file',{ok:true,changed:true},undefined,'tests/test_cli.py');
  const one={ok:true,tests:{total:1,passed:1,failed:0}};
  assert.match(observe('run_tests',one),/4 to 1.*public example still fails/);
  assert.equal(observe('run_tests',one),undefined);
  assert.equal(events.filter(e=>e.kind==='test_count_drop').length,1);
});
test('repeated independent mismatch survives intervening diagnostics and resets on source edit',()=>{
  const {observe}=fixture();
  const failed={gate:'examples',ok:false,text:'wrong value'};
  observe('run_gate',failed);
  observe('bash');
  observe('run_gate',failed);
  observe('run');
  assert.match(observe('python_c'),/same public example failed 2 times/i);
  assert.equal(observe('bash'),undefined);
  observe('patch',{ok:true,changed:true},undefined,'app.py');
  observe('run_gate',failed);
  for(let i=0;i<5;i++)assert.equal(observe('bash'),undefined);
});
test('completion advice is bounded and suppressed after a failure, edit or unresolved expectation',()=>{
  for(const mode of ['pass','smoke','failure','edit','pending','disabled']){
    const {observe,flow}=fixture();
    flow.session.tuning.hints=mode!=='disabled';
    observe('run_tests',{ok:true},{ok:true,gate:mode==='smoke'?'smoke':'tests'});
    if(mode==='failure')observe('run',{ok:false});
    if(mode==='edit')observe('patch',{changed:true,ok:true},undefined,'app.py');
    if(mode==='pending')observe('run',{ok:true},undefined,undefined,1);
    const hints=Array.from({length:7},()=>observe('bash')).filter(Boolean);
    assert.equal(hints.length,mode==='pass'?1:0,mode);
  }
});
test('file metadata sorting preserves default project order and uses UTF-8 bytes',async()=>{
  const t=await toolbox({mode:'workspace'});
  t.project.write('z.txt','abc');
  t.project.write('a.txt','éé');
  t.project.write('b.txt','a\nb');
  const first=async args=>(await t.execute('list_files',args)).text.split(' ')[0];
  assert.equal(await first({sort:'bytes',descending:true}),'a.txt');
  assert.equal(await first({sort:'lines',descending:true}),'b.txt');
  assert.equal(await first({}),'z.txt');
  await assert.rejects(first({sort:'size'}),/Sort by/);
});
test('wrapper correction wins over stderr and repetition on the first call',async()=>{
  const tools=await toolbox({mode:'workspace'}),events=[];
  tools.worker={};
  tools.schemas.push(schema('node_e','',['command']));
  tools.execute=async()=>({ok:false,exit:1,execution:{},text:'SyntaxError',stderrCause:'SyntaxError'});
  const model={connect:async()=>'test',chat:async()=>({message:{tool_calls:[
    {id:'1',function:{name:'node_e',arguments:JSON.stringify({command:'node -e "print(5)"'})}}
  ]}})};
  await new Session({model,tools,maxTurns:1,sink:e=>events.push(e)}).run('try');
  assert.match(events.find(e=>e.kind==='recommendation').text,/Remove the node -e wrapper/);
});
