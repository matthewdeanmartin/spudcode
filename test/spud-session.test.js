'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {render}=require('../src/spud/events');
const {LocalModel}=require('../src/spud/model');
const {options}=require('../scripts/web.cjs');
function mock(replies){
  return {connect:async()=>'fixture',chat:async(messages,tools)=>({message:replies.shift()})};
}
const call=(name,args)=>({tool_calls:[{id:'a',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
test('draft refuses unsolicited execution and unsupported options',async()=>{
  const s=new Session({model:mock(Array(3).fill(call('run',{command:'unavailable'})))});
  const result=await s.run('describe');
  assert.equal(result.calls,0);
  assert.throws(()=>options(['--plan']));
  assert.throws(()=>new LocalModel('https://remote.example/v1'));
});
test('skill calls are legible and failures retain the diagnostic',async()=>{
  const skill=call('use_skill',{name:'learn'});
  const events=[];
  const model=mock([skill,skill,skill,skill,call('run',{path:'app.py'}),{content:'Done'},{content:'Failed'}]);
  const tools={brief:'test',schemas:['use_skill','run'].map(name=>({function:{name}})),
    execute:async name=>name==='run'?{ok:false,text:'\x1bModuleNotFoundError',exit:1}:{ok:true,text:'Loaded'}};
  const s=new Session({model,tools,sink:e=>events.push(e)});
  await s.run('test');
  assert.equal(events.filter(e=>e.kind==='warning'&&e.text.includes('repeat_call')).length,2);
  assert.ok(events.some(e=>render(e).includes('use_skill learn')));
  assert.ok(events.some(e=>render(e).includes('ModuleNotFoundError')));
  assert.ok(events.every((e,i)=>e.seq===i+1&&!render(e).includes('\x1b')));
});
test('cancelling a pending turn stops inference and unlocks session',async()=>{
  const model=mock([]);
  model.chat=(_,__,signal)=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error())));
  const s=new Session({model});
  const pending=s.run('hello');
  await assert.rejects(s.run('busy'),/busy/);
  s.cancel();
  assert.equal((await pending).reason,'cancelled');
  assert.equal(s.active,null);
});
