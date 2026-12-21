'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const A=require('../ui/applets');
test('script handles are opt-in, transactional and confined to one unmodified try',async()=>{
  const app=A.create('website','site');
  const execute=async({state,transform})=>{
    state.n=(state.n||0)+1;
    if(transform==='fail')throw Error('failed probe');
    return {state,text:String(state.n)};
  };
  const tools=A.toolbox(app,execute,false,false,{agentScripts:'js',stateful:true});
  const call=(action,source)=>tools.execute(source?'run_js':'scratch',source?{source,handle:'sales'}:{handle:'sales',action},null,'agent-scripts');
  await call('open');
  assert.equal((await call(null,'ok')).text,'1');
  await assert.rejects(call(null,'fail'));
  assert.equal((await call(null,'ok')).text,'2');
  await call('reset');
  assert.equal((await call('inspect')).text,'{}');
  await call('close');
  await assert.rejects(call('inspect'));
  await call('open');
  app.project.write('app.js','let x=2');
  await assert.rejects(call('inspect'));
  await call('open');
  tools.resetAttempt();
  await assert.rejects(call('inspect'));
  assert.ok(!A.toolbox(app,execute,false,false,{agentScripts:'js'}).scriptSchemas.some(s=>s.function.name==='scratch'));
});
