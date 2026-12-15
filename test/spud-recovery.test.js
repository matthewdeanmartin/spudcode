'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {Recovery}=require('../src/spud/recovery');
const call=(name,args)=>({role:'assistant',tool_calls:[{id:'a',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const repeat=call('list_files',{});
function fixture(replies){
  return {id:'tiny',connect:async()=>'tiny',chat:async()=>({message:replies.shift()})};
}
test('identical checks redirect then stop and a real edit resets counts',()=>{
  const r=new Recovery(), fail=()=>r.observe('run',{path:'a.py'},{ok:false,text:'syntax error'});
  assert.equal(fail(),undefined);assert.equal(fail(),'redirect');assert.equal(fail(),'stalled');
  r.observe('patch',{path:'a.py'},{ok:true,changed:true,text:'saved'});
  assert.equal(fail(),undefined);
});
test('local handoff keeps files and evidence without submitting another draft to a remote server',async()=>{
  const tools=await toolbox({mode:'workspace'});
  let seen;
  const fallback={id:'large',connect:async()=>'large',chat:async m=>{seen=m.at(-1).content;return {message:{content:'done'}}}};
  const model=fixture([call('write_file',{path:'app.py',content:'print(1)'}),...Array(7).fill(repeat)]);
  const s=new Session({tools,model,fallback});
  const result=await s.run('write a program');
  assert.equal(result.reason,'answered');
  assert.match(seen,/app.py/);
  assert.match(seen,/write a program/);
  assert.equal(tools.project.read('app.py'),'print(1)');
});
test('offline secondary saves a manual handoff',async()=>{
  const tools=await toolbox({mode:'workspace'});
  const fallback={connect:async()=>{throw Error('offline')}};
  const s=new Session({tools,model:fixture(Array(7).fill(repeat)),fallback});
  assert.equal((await s.run('task')).reason,'awaiting_local_model');
  assert.match(s.pending,/task/);
});
test('a plan cannot satisfy a required file and missing is distinct from zero',async()=>{
  const tools=await toolbox({mode:'workspace'});
  const s=new Session({tools,required:'game.py',model:fixture([{content:'done'},{content:'done'}])});
  assert.equal((await s.run('code')).reason,'missing');
});
test('session memory stays in the tool instance',async()=>{
  const t=await toolbox({mode:'workspace'});
  await t.execute('memory_remember',{name:'tests',content:'pytest'});
  assert.match((await t.execute('memory_load',{})).text,/pytest/);
  assert.equal((await (await toolbox({mode:'workspace'})).execute('memory_load',{})).text,'{}');
});
