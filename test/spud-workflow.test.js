'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {testReport}=require('../src/spud/workflow');
async function scenario(actions,gate){
  const tools=await toolbox({mode:'workspace'});
  tools.worker={execute:async()=>{}};
  const events=[];
  const contract={required:['main.js'],check:async files=>({gate,ok:files['main.js']==='good',text:'fixture check'})};
  const model={connect:async()=>'test',chat:async()=>{
    const next=actions.shift();
    return {message:next?{tool_calls:[{id:'x',function:{name:'write_file',arguments:JSON.stringify({path:'main.js',content:next})}}]}:{content:'done'}};
  }};
  const session=new Session({tools,model,contract,sink:event=>events.push(event)});
  const result=await session.run('task');
  return {result,events,session,tools};
}
test('public gates redirect missing work and allow revision after a failure',async()=>{
  const {result,events}=await scenario([null,'bad',null,'good',null]);
  assert.equal(result.verification.ok,true);
  assert.ok(events.some(e=>e.stage==='recover'&&e.text.includes('Missing')));
});
test('select a verified snapshot without losing the latest attempt',async()=>{
  const {session,tools,result}=await scenario(['good','bad',null,null]);
  assert.equal(tools.project.read('main.js'),'good');
  assert.equal(result.reason,'failed_check');
  const last=session.revisions.list().find(e=>e.label==='Latest attempt');
  session.restore(last.id);
  assert.equal(tools.project.read('main.js'),'bad');
  assert.equal(session.verification,null);
});
test('identical failing completion is bounded and no tests is not a pass',async()=>{
  const {events}=await scenario([null,null]);
  assert.equal(events.filter(e=>e.stage==='recover').length,2);
  assert.equal(testReport('javascript',{status:0,stdout:'# pass 0'}).ok,false);
  assert.equal(testReport('javascript',{status:0,stdout:'# pass 1'}).ok,true);
});

test('restoring a smoke-only snapshot preserves the evidence level',async()=>{
  const {session,events}=await scenario(['good','bad',null,null],'smoke');
  assert.equal(session.verification.gate,'smoke');
  assert.match(events.findLast(e=>e.stage==='deliver').text,/behavior unverified/);
  assert.equal(events.find(e=>e.kind==='restore').gate,'smoke');
  assert.equal(session.revisions.list().some(r=>r.verified),false);
});
