'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');

async function fixture(batch,configure=()=>{}){
  const tools=await toolbox({mode:'workspace'}),events=[];
  configure(tools);
  const replies=[{tool_calls:batch.map(([name,args],i)=>({id:'call-'+i,function:{name,arguments:typeof args==='string'?args:JSON.stringify(args)}}))},{content:'Done'},{content:'Done'}];
  const model={connect:async()=>'fixture',chat:async()=>({message:replies.shift()})};
  const session=new Session({temporary:true,inspect:true,model,tools,sink:e=>events.push(e)});
  await session.run('test');
  return {session,events};
}
test('batch order survives malformed arguments, invalid layout and a worker call',async()=>{
  const {events}=await fixture([['list_files','{oops'],['patch',{path:'__tests__/a.py',old_str:'a',new_str:'b'}],['list_files',{}]],t=>{
    t.worker={execute:async()=>({status:0})};
    t.execute=((run)=>(name,args,signal)=>name==='list_files'?t.worker.execute({command:'true'},signal).then(()=>({ok:true,text:'ok'})):run(name,args,signal))(t.execute);
  });
  const tools=events.filter(e=>e.kind==='tool');
  assert.deepEqual(tools.map(e=>e.issue),['arguments','layout',undefined]);
  assert.equal(events.find(e=>e.kind==='request').args,'{oops');
  assert.match(tools[1].text,/Flat project/);
  assert.equal(events.some(e=>e.kind==='recommendation'),false);
  for(const e of events.filter(e=>['execution','result'].includes(e.kind))){
    assert.deepEqual([e.turn,e.position,e.batch,e.callId],[1,3,3,'call-2']);
  }
});
