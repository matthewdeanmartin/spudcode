'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {prepare}=require('../src/spud/consult');
const policy={consult:'allowed'},call={question:'Check this calculation',role:'advisor'};
test('fresh same-model consultation has no history or endpoint selection',()=>{
  const p=prepare(call,policy,'local');
  assert.deepEqual(p.messages.map(m=>m.role),['system','user']);
  for(const extra of [{endpoint:'evil'},{role:'__proto__'},{limit:3000},{system:'bad'},{credentials:'bad'}])
    assert.throws(()=>prepare({...call,...extra},policy,'local'));
  assert.throws(()=>prepare(call,{},'local'));
  assert.throws(()=>prepare(call,policy,'openrouter'));
});

test('broker calls only the loaded model with no tools or inherited prompt',async()=>{
  const broker=require('../src/spud/browser-turn').turns();
  const session={name:'sample',runtime:{target:'web'},threads:{active:1},history:[{role:'user',content:'private'}],
    options:{browser:policy},tools:{project:{snapshot:()=>({})}},model:{id:'loaded',provider:'local',chat:async(messages,tools,signal,preset)=>{
      assert.deepEqual(tools,[]);assert.ok(!JSON.stringify(messages).includes('private'));
      assert.equal(preset.max_tokens,512);return {message:{content:'done'},finish:'stop',usage:{completion_tokens:1}};
    }}};
  const {id}=broker.start(session,{name:'sample',active:1,provider:'local',selected:'loaded'});
  const input={id,messages:[],tools:[],events:[],consult:call};
  for(let i=0;i<3;i++){
    const r=await broker.handle(session,'/browser-chat',input);
    assert.equal(r.model,'loaded');assert.equal(r.answer,'done');
  }
  await assert.rejects(broker.handle(session,'/browser-chat',input),/Three/);
  await broker.handle(session,'/browser-abort',{id});
});
