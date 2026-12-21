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
test('repairs inherit only the strongest graded files and score',async t=>{
  const history=[];
  const b=suite(t,async(c,emit,app,options)=>{
    history.push(options);
    return {score:c.id==='a'?2:1,total:3,files:{'app.js':c.id},details:{checks:[{name:'secret fixture'}]}};
  });
  schedule(b,{jobs:['a','b','c'].map(m=>job(m)),plan:'repair',parallel:1,limit:0});
  await b.done;
  assert.equal(history[0].initial,undefined);
  assert.deepEqual(history[2].initial,{'app.js':'a'});
  assert.match(history[2].repairNote,/2 of 3/);
  assert.doesNotMatch(JSON.stringify(history[2]),/secret fixture/);
});
test('comparisons overlap independent endpoints, respect endpoint locks and cancel by queue ID',async t=>{
  const active=new Set(),observed=[];
  const b=suite(t,async(c,emit,app,{signal})=>{
    assert.ok(!active.has(c.endpoint));active.add(c.endpoint);
    observed.push([c.id,active.size]);
    await new Promise(done=>{signal.addEventListener('abort',done,{once:true});setTimeout(done,50)});
    active.delete(c.endpoint);
    return {score:3,total:3};
  });
  const {queue}=schedule(b,{jobs:[job('a'),job('b'),job('c',8222),job('d')],plan:'compare',parallel:2,limit:0});
  assert.throws(()=>b.cancelAttempt('wrong',1));
  b.cancelAttempt(queue,3);
  b.cancelAttempt(queue,2);
  await b.done;
  assert.deepEqual(observed,[['a',1],['c',2],['b',1]]);
  assert.deepEqual(b.queue.rows.map(r=>r.status),['finished','finished','cancelled','cancelled']);
  assert.equal(b.list().length,3);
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

test('a public starter round-trips and queued runs resolve the pinned version',t=>{
  const pack=require('../src/spud/bench-pack'),root=suite(t).root;
  const spec={prompt:'Make a game',examples:['play','!score=1']};
  const files={'index.html':'<button id="play">Play</button>','app.js':'','style.css':'','src/game.js':'export const points=0'};
  const b=pack.handle({action:'publish',bench:{format:'spud-bench',version:1,name:'Game',target:'site',spec,files}},root);
  assert.deepEqual(pack.unpack(pack.pack(b)),b);
  const [saved]=pack.catalog(root);
  const changed=pack.handle({action:'publish',bench:{...b,files:{...files,'app.js':'// changed'}}},root);
  assert.equal(changed.revision,2);
  assert.deepEqual(pack.lookup(root,saved.id),b);
  assert.throws(()=>pack.validate({...b,files:{...files,'../outside.js':'unsafe'}}));
});
test('a hosted queue applies catalog bounds on every call without a real provider',async t=>{
  const {Router}=require('../src/spud/router');
  const requests=[];
  const router=new Router({key:'fake-token'},async(url,init)=>{
    if(url.endsWith('/models'))return Response.json({data:[{id:'fixture',supported_parameters:['tools'],
      context_length:10000,pricing:{prompt:'0.000001',completion:'0.000002'}}]});
    requests.push(JSON.parse(init.body));
    return Response.json({choices:[{message:{role:'assistant',content:'complete'}}],usage:{cost:0.002}});
  });
  const b=suite(t,async c=>{await c.chat([],[],AbortSignal.timeout(1000));return {score:1,total:2}});
  const prepared=await prepare({plan:'escalate',order:[{provider:'openrouter',id:'fixture'}],tries:2,limit:0.1,allowHosted:true},async m=>{
    const client=router.client(m.model);
    await client.connect(AbortSignal.timeout(1000));
    return {client,options:{...job(m.model).options,provider:'openrouter'}};
  },router);
  schedule(b,prepared);await b.done;
  assert.equal(requests.length,2);
  assert.equal(requests[1].provider.max_price.completion,2);
  assert.equal(b.queue.ledger.spent,0.004);
});
