'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {Session,validateLoop}=require('../src/spud/session');
const {create,toolbox}=require('../ui/applets');
const config={tries:3,minutes:1};
const save=content=>({tool_calls:[{id:'save',type:'function',function:{name:'write_file',arguments:JSON.stringify({path:'app.js',content})}}]});
function setup(replies,strategy='agent'){
  const events=[],inputs=[];
  const tools=toolbox(create('modular','site'),async({files})=>files['app.js']==='let done=true;'?
    {ok:true,text:'passed'}:{ok:false,text:'expected a working counter'},false,false,{agentScripts:true});
  const model={id:'fixture',connect:async()=>model.id,chat:async messages=>{
    inputs.push(structuredClone(messages));
    const reply=replies.shift();
    if(reply instanceof Error)throw reply;
    return {message:reply||{content:'finished'}};
  }};
  const session=new Session({tools,model,strategy,temporary:true,maxTurns:2,sink:e=>events.push(e)});
  return {session,events,inputs,tools};
}
for(const strategy of ['agent','agent-scripts','guided'])test('fresh '+strategy+' tries retain edits and stop at passing checks',async()=>{
  const {session,events,inputs,tools}=setup([save('let broken=true;'),{content:'previous answer'},save('let done=true;'),{content:'fixed'}],strategy);
  session.history=[{role:'user',content:'previous conversation'}];
  await tools.execute('memory_remember',{content:'old scratch note'});
  const result=await session.run('Make the counter work',config);
  assert.equal(result.reason,'verified');
  assert.equal(events.filter(e=>e.kind==='attempt').length,2);
  const retry=inputs.find(m=>m[1]?.content.includes('Repair the current saved files'));
  assert.ok(retry);
  assert.deepEqual(retry.map(m=>m.role),['system','user']);
  assert.match(retry[1].content,/Make the counter work.*expected a working counter/s);
  assert.doesNotMatch(JSON.stringify(retry),/previous answer|previous conversation|old scratch note/);
  assert.equal(tools.workingNote(),'');
  assert.equal(tools.project.read('app.js'),'let done=true;');
  assert.equal(session.active,null);
});
test('limit includes the first attempt, provider errors and cancellation end the loop',async()=>{
  const a=setup([]);
  assert.equal((await a.session.run('goal',config)).reason,'failed_check');
  assert.equal(a.inputs.length,3);
  const b=setup([Error('provider down')]);
  assert.equal((await b.session.run('goal',config)).reason,'error');
  assert.equal(b.inputs.length,1);
  const c=setup([]);
  const pending=c.session.run('goal',config);
  await assert.rejects(c.session.run('another'),/busy/);
  c.session.cancel();
  assert.equal((await pending).reason,'cancelled');
  assert.equal(c.events.filter(e=>e.kind==='attempt').length,1);
});
test('loop validates bounds and refuses read-only tasks',()=>{
  for(const patch of [{tries:0},{tries:11},{minutes:-1},{minutes:121},{tries:1.2}])
    assert.throws(()=>validateLoop({...config,...patch},'guided',true));
  assert.throws(()=>validateLoop(config,'investigate',true));
  assert.throws(()=>validateLoop(config,'guided',false));
  assert.deepEqual(validateLoop(config,'tdd',true),config);
});
test('browser broker shares one spend threshold and enforces try and turn counts',async()=>{
  const {session}=setup([]);
  session.runtime={task:'modular',target:'site'};
  session.model.provider='openrouter';
  session.model.chat=async()=>({usage:{cost:0.06}});
  session.options={browser:{turns:1,cost:0.1}};
  const broker=require('../src/spud/browser-turn').turns();
  const {id}=broker.start(session,{tempId:session.tempId,provider:'openrouter',selected:'fixture',loop:config});
  const chat=attempt=>broker.handle(session,'/browser-chat',{id,attempt,events:[],messages:[],tools:[]});
  await chat(1);
  await assert.rejects(chat(1),/turn limit/);
  await assert.rejects(chat(4),/Invalid/);
  assert.match((await chat(2)).budgetStop,/spend limit/);
  await assert.rejects(chat(3),/spend limit/);
  await broker.handle(session,'/browser-abort',{id});
});
