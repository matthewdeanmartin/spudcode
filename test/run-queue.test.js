'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Benchmarks}=require('../src/spud/benchmarks');
const {schedule,prepare,meter}=require('../src/spud/run-queue');
function suite(t,runner){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'web-queue-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return new Benchmarks(root,runner);
}
function job(model,port=8111){
  return {client:{endpoint:'http://127.0.0.1:'+port+'/v1'},attempt:1,options:{model,provider:'local',app:'meeting-web',mode:'applet',workflow:'guided',shell:'tools',seconds:30}};
}
test('escalation stops at a verified perfect score with a non-nine denominator',async t=>{
  const b=suite(t,async c=>({score:c.id==='a'?2:3,total:3}));
  schedule(b,{jobs:['a','b','c'].map(m=>job(m)),plan:'escalate',parallel:1,limit:0});
  await b.done;
  assert.equal(b.list().length,2);
  assert.equal(b.read(b.queue.winner).model,'b');
  assert.equal(b.queue.rows.at(-1).status,'skipped');
  assert.equal(b.list()[0].total,3);
});
test('hosted queues require opt-in and reserve across overlapping requests',async()=>{
  await assert.rejects(prepare({plan:'escalate',order:[{provider:'openrouter'}],tries:1,limit:1}),/Allow hosted/);
  const ledger={spent:0,reserved:0,limit:0.1};
  const c=meter({chat:async()=>({usage:{cost:.01}})},ledger,{reserve:.06});
  const first=c.chat();
  await assert.rejects(c.chat(),/Shared budget/);
  await first;
  assert.equal(ledger.spent,.01);assert.equal(ledger.reserved,0);
  const missing={spent:0,reserved:0,limit:1};
  await meter({chat:async()=>({})},missing,{reserve:.03}).chat();
  assert.equal(missing.spent,.03);
  assert.match(missing.block,/Charge unavailable/);
});
