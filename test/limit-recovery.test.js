'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {extend,current,capture}=require('../src/spud/continuation');
const {turns}=require('../src/spud/browser-turn');
function fixture(){
  const files={'app.js':'work'},session={name:'caps',strategy:'guided',threads:{active:1,current:{}},
    tools:{project:{snapshot:()=>files}},runtime:{target:'web'},model:{id:'model',provider:'openrouter'},history:[]};
  const lease={started:Date.now(),callCount:2,output:90,spent:0.01};
  const reason=reason=>capture(session,lease,[{kind:'task',text:'original'},{kind:'stop',reason}],{text:'7/8'});
  const offer=session.threads.current.offer=reason('deadline');
  return {files,session,lease,reason,offer,input:{id:offer.id,turns:2,minutes:2,cost:0.01}};
}
test('only genuine limits offer recovery and stale work is blocked',()=>{
  const {files,session,reason,input}=fixture();
  for(const r of ['turn_budget','tool_budget','token_limit','spend_limit','deadline'])assert.equal(reason(r).evidence,'7/8');
  for(const r of ['error','cancelled','answered','failed_check'])assert.equal(reason(r),undefined);
  assert.throws(()=>extend(session,{...input,cost:0}));
  assert.equal(extend(session,input).task,'original');
  files['app.js']='new';assert.ok(current(session).stale);assert.throws(()=>extend(session,input));
});
test('consume a continuation once and carry cumulative billing into the next offer',async()=>{
  const {session,lease,input,offer}=fixture();
  const broker=turns();
  const params={name:'caps',active:1,provider:'openrouter',selected:'model',extend:input};
  const start=broker.start(session,params);
  assert.throws(()=>broker.start(session,params));
  await broker.handle(session,'/browser-abort',{id:start.id});
  assert.throws(()=>broker.start(session,params));
  const next=capture(session,{...lease,prior:offer,unknown:true},[{kind:'stop',reason:'spend_limit'}]);
  assert.equal(next.cost,.02);assert.equal(next.calls,4);assert.equal(next.previous,offer.id);
  session.threads.current.offer=next;
  assert.throws(()=>extend(session,{...input,id:next.id}));
});
