'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {grade,trial}=require('../bench/lotto');
const first=[1,2,3,4,5,49],second=[1,2,3,4,6,49];
const good=[[],first,...Array(31).fill(second)];

test('lotto grader checks the zero case, all draws and variation',()=>{
  assert.equal(grade(good).pass,true);
  assert.equal(grade(good.slice(1)).pass,false);
  assert.equal(grade([null,...good.slice(1)]).pass,false);
  assert.equal(grade([[],...Array(32).fill(first)]).pass,false);
  for(const bad of [null,{},new Array(6),[1], [1,2,3,4,5,5],[1,2,3,5,4,6],
    [0,2,3,4,5,6],[1,2,3,4,5,50],[1,2,3,4,5,6.5],[1,2,3,4,5,'6']]){
    assert.equal(grade([...good.slice(0,-1),bad]).pass,false);
  }
});

test('chat preserves the task and both answers but gives a promise no credit',async()=>{
  let turn=0;
  const model={id:'stub',connect:async()=>'stub',async chat(messages,tools){
    assert.match(messages[0].content,/lotto number picker/);
    assert.ok(tools.some(t=>t.function.name==='write_file'));
    if(turn++)assert.equal(messages.at(-2).content,'Yes.');
    return {message:{content:turn===1?'Yes.':'Right away!'}};
  }};
  const row=await trial(model,async({inputs})=>inputs.map(()=>null),'chat',17);
  assert.deepEqual(row.steps.map(s=>[s.reason,s.calls]),[['answered',0],['answered',0]]);
  assert.equal(row.checks.pass,false);
});

test('a saved solution is graded independently of the model final answer',async()=>{
  const source='function main(data){ /* fixture */ }';
  const model={id:'stub',connect:async()=>'stub',async chat(messages){
    if(messages.length>2)return {message:{content:'Done.'}};
    return {message:{tool_calls:[{id:'a',type:'function',function:{name:'write_file',
      arguments:JSON.stringify({path:'app.js',content:source})}}]}};
  }};
  const row=await trial(model,async job=>job.source===source?good:[],'direct',42);
  assert.equal(row.steps[0].calls,1);
  assert.equal(row.checks.pass,true);
});
