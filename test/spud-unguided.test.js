'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {create,toolbox}=require('../ui/applets');
const call=(name,args={})=>({tool_calls:[{type:'function',id:name,function:{name,arguments:JSON.stringify(args)}}]});
function fixture(strategy,replies,{shell=true,pass=true}={}){
  const events=[],requests=[],jobs=[];
  const app=create('website','site');
  const tools=toolbox(app,async job=>{
    jobs.push(job);
    return job.preview?{ok:pass,text:pass?'Rendered':'Missing content'}:{exit:0,text:'42'};
  },shell,false,{agentScripts:true,lint:async()=>''});
  tools.checkOnSave=()=>true;
  const model={id:'test',connect:async(_,mode)=>{assert.equal(mode,'tools');return 'test'},
    async chat(messages,schemas){
      requests.push({messages:structuredClone(messages),names:schemas.map(s=>s.function.name)});
      assert.ok(replies.length,'unrequested coaching turn');
      return {message:replies.shift()};
    }};
  const session=new Session({tools,model,strategy,inspect:true,sink:e=>events.push(e)});
  session.options={editingMode:'whole-files',instructions:'Keep the heading.'};
  return {events,requests,jobs,session};
}
test('bounded agent denies commands even on a Bash project, offers debugging immediately and takes no repair turn',async()=>{
  const {session,requests,events,jobs}=fixture('agent',[
    call('bash',{command:'echo unwanted'}),call('write_file',{path:'app.js',content:'let x=2;'}),
    call('read_file',{path:'app.js'}),{content:'Done.'}
  ],{pass:false});
  await assert.rejects(session.tools.execute('bash',{command:'echo blocked'},undefined,'agent'));
  const r=await session.run('Update app');
  assert.equal(r.reason,'failed_check');
  assert.equal(r.text,'Done.');
  assert.equal(requests.length,4);
  for(const {names,messages} of requests){
    assert.ok(!names.includes('bash')&&names.includes('interact')&&names.includes('lint_js'));
    assert.equal(messages.filter(m=>m.role==='user').length,1);
    assert.match(messages[0].content,/Keep the heading/);
  }
  assert.equal(jobs.length,1);
  assert.ok(jobs[0].preview);
  assert.equal(jobs[0].files['app.js'],'let x=2;');
  assert.ok(events.some(e=>e.kind==='tool'&&e.name==='bash'&&!e.ok));
  assert.ok(!events.some(e=>e.kind==='recommendation'));
  assert.ok(events.findIndex(e=>e.kind==='check')>events.findIndex(e=>e.kind==='answer'));
});
test('sandbox scripts are scoped to the selected strategy and switching back restores the original menu',async()=>{
  const {session,requests,jobs}=fixture('agent-scripts',[call('bash',{command:'node -e "console.log(42)"'}),{content:'42'}],{shell:false});
  assert.equal((await session.run('Calculate')).reason,'answered');
  assert.ok(requests[0].names.includes('bash'));
  assert.match(jobs[0].command,/console.log/);
  session.setStrategy('guided');
  assert.ok(!session.availableTools.some(s=>s.function.name==='bash'));
  session.setStrategy('agent');
  assert.ok(!session.availableTools.some(s=>s.function.name==='bash'));
});
test('unguided runs retain budgets, rejected edits and cancellation',async()=>{
  const {session,jobs}=fixture('agent',[call('patch',{path:'app.js',old_str:'absent',new_str:'bad'}),call('write_file',{path:'app.js',content:'bad'})]);
  session.maxTools=1;
  const initial=session.tools.project.snapshot();
  assert.equal((await session.run('Change')).reason,'tool_budget');
  assert.deepEqual(session.tools.project.snapshot(),initial);
  assert.equal(jobs.length,0);
  session.model.chat=async()=>{session.cancel();return {message:{content:'stop'}}};
  assert.equal((await session.run('Next')).reason,'cancelled');
});
test('edit-only projects can choose bounded tools but cannot opt into execution',async()=>{
  const tools=await require('../src/spud/tools').toolbox({mode:'workspace',template:'browser'});
  const session=new Session({tools,strategy:'agent'});
  assert.throws(()=>session.setStrategy('agent-scripts'),/sandbox/);
  assert.ok(!session.availableTools.some(t=>['bash','run','run_tests'].includes(t.function.name)));
  assert.ok(session.availableTools.some(t=>t.function.name==='apply_diff'));
});
