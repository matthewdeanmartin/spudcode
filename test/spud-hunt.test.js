'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,grade,definitions}=require('../bench/hunt');
const {schedule}=require('../bench/router');
const {run}=require('../bench/spud');
function solution(qs){return qs.map((q,i)=>(i+1)+'. '+q.expected.join(' ')).join('\n')}
test('matched exploration rotated over six menus and two deterministic layouts',()=>{
  const queue=schedule('hunt',['a','b']).queue;
  assert.equal(queue.length,12);
  for(const id of ['a','b'])assert.deepEqual(new Set(queue.filter(q=>q.id===id).map(q=>q.app)),new Set(Object.keys(definitions)));
  for(const v of ['a','b']){
    const {files,questions}=fixture(v);
    const largest=Object.keys(files).sort((a,b)=>Buffer.byteLength(files[b])-Buffer.byteLength(files[a]))[0];
    assert.equal(questions[1].expected[0],largest+':'+files[largest].trim().split('\n').length);
    const answer=solution(questions);
    const score=s=>grade(questions,s).checks.filter(c=>c.passed).length;
    assert.equal(score(answer),9);
    assert.equal(score(solution(fixture(v==='a'?'b':'a').questions)),0);
    assert.equal(score(answer+'\n1. lib/old.py:4'),8);
    assert.equal(score('4. '+questions[3].expected[0]),0);
    assert.equal(score('4. '+[...questions[3].expected].reverse().join(', ')),1);
    assert.equal(score('1. lib/old.py:4 '+questions[0].expected[0]),0);
    assert.equal(score(''),0);
  }
});
test('structured exploration has no command or edit access and records evidence',async()=>{
  let turn=0;
  const model={id:'mock',connect:async()=>'mock',chat:async(messages,schemas)=>{
    assert.deepEqual(schemas.map(s=>s.function.name),['list_files','read_file','search']);
    if(!turn++)return {message:{tool_calls:[{id:'1',type:'function',function:{name:'list_files',arguments:'{}'}}]}};
    assert.match(messages.at(-1).content,/src\/rates.py/);
    return {message:{content:solution(fixture().questions)}};
  }};
  const r=await run(model,undefined,'hunt-tools');
  assert.equal(r.score,9);
  assert.equal(r.toolCalls,1);
  assert.deepEqual(r.files,r.initial);
  assert.equal(r.events.filter(e=>e.kind==='answer').length,1);
});
