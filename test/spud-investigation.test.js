'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {menu}=require('../bench/hunt');
const {retryBusy}=require('../bench/router');
const call=(name,args)=>({tool_calls:[{id:'t',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
async function investigate(replies,opts={}){
  const events=[],inputs=[];
  const tools=await toolbox({mode:'workspace'});
  tools.project.write('example.py','first\n\nthird\n');
  const model={id:'test',connect:async()=>'test',chat:async(messages,schemas)=>{
    inputs.push({messages:structuredClone(messages),tools:schemas.map(s=>s.function.name)});
    return {message:replies.shift()};
  }};
  const session=new Session({model,tools,strategy:'investigate',sink:e=>events.push(e),inspect:true,...opts});
  return {out:await session.run('Find the third line.'),inputs,events,tools};
}
test('investigations reserve a final answer after the turn or tool budget',async()=>{
  for(const opts of [{maxTurns:2},{maxTools:1}]){
    const r=await investigate([call('read_file',{path:'example.py'}),{content:'example.py:3'}],opts);
    assert.equal(r.out.reason,'answered');
    assert.deepEqual(r.inputs[0].tools,['list_files','read_file','search']);
    assert.deepEqual(r.inputs.at(-1).tools,[]);
    assert.match(r.inputs.at(-1).messages.at(-1).content,/final answer now/);
  }
});
test('invalid evidence gets one verification turn, no access to grading keys or edits',async()=>{
  const r=await investigate([{content:'missing.py:3 example.py:4'},{content:'example.py:3'}]);
  assert.equal(r.out.text,'example.py:3');
  assert.match(r.inputs[1].messages.at(-1).content,/missing.py:3, example.py:4/);
  const denied=await investigate([call('write_file',{path:'example.py',content:'overwrite'}),{content:'cannot'}]);
  assert.equal(denied.tools.project.read('example.py'),'first\n\nthird\n');
});
test('repeated negative results trigger an evidence reminder across distinct queries',async()=>{
  const r=await investigate(['z','zz','zzz'].map(query=>call('search',{query})).concat({content:'No matches'}));
  assert.ok(r.events.some(e=>e.kind==='recommendation'&&e.text.includes('No new evidence')));
});
test('mixed menu order is reproducible, reversed on layout B and never changes single menus',()=>{
  const a=[1,2,3,4,5,6,7],first=menu(a,'fixture','a');
  assert.deepEqual(menu(a,'fixture','a'),first);
  assert.deepEqual(menu(a,'fixture','b'),first.slice().reverse());
  assert.deepEqual(menu([1,2,3],'fixture','b'),[1,2,3]);
});
test('gateway failures including embedded OpenRouter 504 retry once within a turn',async()=>{
  for(const status of ['200 code 504','502 code 0','503 code 503']){
    let count=0;
    const client=retryBusy({async chat(){count++;throw Error('OpenRouter failure '+status)}},async()=>{});
    await assert.rejects(client.chat([],[],new AbortController().signal),/OpenRouter/);
    assert.equal(count,2);
  }
});
test('provider errors after dispatched tools retain evidence without recording a zero',()=>{
  const {summary,personal}=require('../src/spud/metrics');
  const row=summary({mode:'hunt',stopReason:'error',toolCalls:9,status:'finished',score:0,events:[{kind:'response',failed:true}]});
  assert.equal(row.providerError,true);
  assert.equal(row.score,null);
  assert.equal(row.partialScore,0);
  assert.deepEqual(personal([row]),[]);
  const valid=summary({mode:'hunt',stopReason:'answered',toolCalls:9,status:'finished',score:0});
  assert.equal(personal([valid])[0].score,0);
});
test('rate limit waits reuse the request within the same session and respect cancellation',async()=>{
  const waits=[],s=new AbortController();
  const client=retryBusy({async chat(){throw Error('OpenRouter failure 429 code 429')}},async n=>waits.push(n));
  await assert.rejects(client.chat([],[],s.signal),/429/);
  assert.deepEqual(waits,[5000,15000,30000]);
  s.abort();
  await assert.rejects(client.chat([],[],s.signal));
  assert.equal(waits.length,3);
});
