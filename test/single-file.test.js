'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {singleFile,extract} = require('../src/governor/single_file');
const {task:game} = require('../bench/second-date-contract');
const {inputs} = require('../bench/check-dating');
const task = {
  language:'Python 3',filename:'reverse.py',tags:['python','py'],
  specification:'Reverse the input string.',
  examples:['abc','1','ok','abcd'].map(s=>({input:s,expected:[...s].reverse().join('')})),
};
const reply = content=>({content,finish:'stop'});

function fixture(replies,passes,options={}) {
  const prompts=[],calls=[];
  const generate = async prompt=>{
    prompts.push(prompt);
    const next=replies.shift();
    if (next instanceof Error) throw next;
    return typeof next==='string' ? reply(next) : next;
  };
  const execute = async input=>{
    calls.push(input);
    const good=passes.shift();
    if (typeof good==='string') return {diagnostic:good};
    return input.inputs.map((s,i)=>({stdout:good.includes(i)?task.examples[i].expected+'\n':'bad',status:0}));
  };
  return singleFile({task,generate,execute,...options}).then(result=>({result,prompts,calls}));
}

test('draft mode asks once, compiles only and preserves the original reply',async()=>{
  const raw = '~~~python\nprint(input()[::-1])\n~~~'.replaceAll('~',String.fromCharCode(96));
  const {result,prompts,calls}=await fixture([raw],[[]],{mode:'draft'});
  assert.equal(result.reason,'draft_only');
  assert.equal(prompts.length,1);
  assert.deepEqual(calls,[{filename:'reverse.py',source:'print(input()[::-1])\n',compile:true,inputs:[],order:[]}]);
  assert.equal(result.attempts[0].reply.content,raw);
  assert.equal((await fixture(['print('],['invalid'],{mode:'draft'})).result.reason,'syntax_error');
});

test('reject incomplete, empty, oversize, ambiguous and prose without execution',async()=>{
  const fence=String.fromCharCode(96).repeat(3);
  for (const response of ['', '   ', 'x'.repeat(65536),fence+'py\npass',
    (fence+'py\npass\n'+fence+'\n').repeat(2),{finish:'length',content:'pass'},'I cannot do that.']) {
    const {result,prompts,calls}=await fixture([response],[],{task:game});
    assert.equal(result.selected,null);
    assert.equal(prompts.length,1);
    assert.equal(calls.length,0);
  }
  assert.throws(()=>extract(reply(fence+'js\npass\n'+fence),['py']),/wrong_language/);
});

test('clean draft stops immediately',async()=>{
  const {result,prompts}=await fixture(['pass'],[[0,1,2,3]]);
  assert.equal(result.reason,'public_clean');
  assert.equal(prompts.length,1);
});

test('guided mode sends only the shortest counterexample, accepts strict improvement',async()=>{
  const {result,prompts}=await fixture(['initial','better'],[[2],[1,2]]);
  assert.equal(prompts.length,2);
  assert.match(prompts[1],/initial/);
  assert.match(prompts[1],/"input":"1"/);
  assert.doesNotMatch(prompts[1],/abc|cba|flowers/);
  assert.equal(result.selected,1);
  assert.equal(result.reason,'improved');
});

test('reject a larger total with a regression and keep draft on inconclusive repairs',async()=>{
  for (const [second,passes,reason] of [
    ['other',[1,2,3],'regression'],['other',[0],'no_gain'],['initial',[],'unchanged'],
    [{finish:'length',content:'partial'},[],'incomplete_response'],[new Error('unreachable'),[],'unreachable']]) {
    const {result,calls}=await fixture(['initial',second],[[0],passes]);
    assert.equal(result.reason,reason);
    assert.equal(result.selected,0);
    assert.equal(calls.length,['no_gain','regression'].includes(reason)?2:1);
  }
});

test('syntax failure produces one focused repair',async()=>{
  const {result,prompts}=await fixture(['print(','pass'],['syntax at line 1',[1]]);
  assert.match(prompts[1],/syntax at line 1/);
  assert.equal(result.selected,1);
});

test('pass deadline covers replacement and keeps checked draft',async()=>{
  let calls=0;
  const {result}=await fixture([],[[0]],{budgetMs:25,generate:async(prompt,signal)=>{
    if (!calls++) return reply('initial');
    await require('node:timers/promises').setTimeout(1000,null,{signal});
  }});
  assert.equal(result.reason,'deadline');
  assert.equal(result.selected,0);
});

test('public examples do not duplicate held-out inputs',()=>{
  for (const e of game.examples) assert.ok(!inputs().includes(e.input));
});
test('optional focused prompt keeps the original source layout and points out missing output',async()=>{
  const source = 's = input()\nprint(s)';
  const {prompts,result}=await fixture([source,source],[],{mode:'guided-diff',
    task:{...task,examples:[{input:'x',expected:'x\ndone'}]},
    execute:async()=>[{stdout:'x\n',status:0}]});
  assert.ok(prompts[1].includes(source));
  assert.match(prompts[1],/line 2\. Expected "done", received \(missing\)/);
  assert.equal(result.reason,'unchanged');
});
