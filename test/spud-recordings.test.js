'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {summary,personal}=require('../src/spud/metrics');
const trace=require('../ui/replay');
const {redact}=require('../scripts/public-traces.cjs');
const events=[
  {kind:'input',turn:1,at:0,messages:[{role:'user',content:'Write a script'}]},
  {kind:'response',turn:1,at:1,message:{content:'Saving the script',tool_calls:[{function:{name:'write_file'}}]}},
  {kind:'usage',at:1,turn:1,input:100,output:30},
  {kind:'request',id:1,at:2,name:'write_file',args:{path:'app.py',content:'print(123)'}},
  {kind:'tool',id:1,at:3,name:'write_file',ok:true,changed:true,target:'app.py',text:'Saved'}
];
test('recording filters distinguish actual messages and code from sparse logs',()=>{
  const run={events,files:{'app.py':'print(123)'},status:'finished'};
  const row=personal([summary(run)])[0];
  assert.equal(row.evidence,'full');
  assert.doesNotMatch(JSON.stringify(row),/Saving|print|script/);
  assert.equal(summary({...run,events:events.slice(2)}).evidence,'code');
  assert.equal(summary({...run,events:[...events,{kind:'input'}]}).evidence,'code');
  assert.equal(summary({events:events.slice(2)}).evidence,'partial');
  assert.equal(summary({}).evidence,undefined);
});
test('human report includes prompts, ordinary model text, call arguments and tool outcomes',()=>{
  const report=trace.report({events});
  for(const value of ['Write a script','Saving the script','100 input tokens / 30 output tokens','write_file','print(123)','Saved'])
    assert.ok(report.includes(value),value);
});
test('public empty reply signal survives redaction without retaining private warning contents',()=>{
  const events=redact([{kind:'usage',at:0,input:1113,output:80,turn:2},
    {kind:'warning',at:0,text:'Intercepted empty_response private'}]);
  assert.deepEqual(events[1],{kind:'warning',code:'empty_response',at:0});
  const [turn]=trace.analyse(events);
  assert.match(trace.describe(turn.rows[0]).blocks[0].text,/Empty response/);
});
test('missing capture, parameterless tools and held edits have different explanations',()=>{
  const events=[{kind:'tool',name:'list_files',at:0,ok:true},
    {kind:'tool',name:'write_file',at:1,ok:false,target:'src/store.mjs',issue:'Workflow blocked edit',publicReplay:true},
    {kind:'request',name:'patch',at:2,args:{}}];
  const report=trace.report({events});
  assert.doesNotMatch(report,/No arguments required/);
  assert.match(report,/public replay omits tool arguments/);
  assert.match(report,/Received an empty object/);
  assert.match(report,/Test-first mode blocked/);
  assert.doesNotMatch(report,/Tool output/);
});

test('quiet parameterless calls, one shared capture warning, and visible unexpected input',()=>{
  const events=[];
  for(const name of ['run_tests','list_files','memory_load']){
    for(const args of [{},undefined,'{}']){
      const id=events.length;
      events.push({kind:'request',name,id,at:id,args},{kind:'tool',name,id,at:id+1,ok:true});
    }
  }
  assert.doesNotMatch(trace.report({events}),/Arguments|No arguments|gap in the log/);
  assert.equal(trace.callArgs({name:'list_files'},{extra:1}),'extra = 1');
  for(const name of ['read_file','patch']){
    const id=events.length;
    events.push({kind:'request',name,id,at:id},{kind:'tool',name,id,at:id+1,ok:true});
  }
  for(const html of [false,true]){
    const output=trace.report({events},html);
    assert.equal(output.match(/gap in the log/g)?.length,1);
    assert.match(output,/2 tool calls/);
    assert.doesNotMatch(output,/Arguments unavailable|No arguments/);
  }
});
