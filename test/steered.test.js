'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {singleFile,extract}=require('../src/governor/single_file');
const task={filename:'count.py',language:'Python',tags:['py'],specification:'Count.',
  examples:[{input:'abcd',expected:'4'},{input:'ab',expected:'2'},{input:'e',expected:'1'}]};
const stop=content=>({finish:'stop',content});
const fence=String.fromCharCode(96).repeat(3);
const block=fence+'py\nprint(1)\n'+fence;

test('steered tolerates a single fenced file with prose only when complete',()=>{
  assert.equal(extract(stop('Here\n'+block+'\nExplanation'),['py'],true),'print(1)\n');
  for (const text of [block+'\n'+block,block.slice(0,-3),block+'extra',block.replace('py','js')])
    assert.throws(()=>extract(stop(text),['py'],true));
  assert.throws(()=>extract({content:block,finish:'length'},['py'],true));
});

test('steered runs the failing input first, restores order and keeps earlier passes',async()=>{
  for (const regress of [true,false]) {
    const prompts=[],orders=[];
    const result=await singleFile({mode:'steered',task,
      generate:async p=>{prompts.push(p);return stop(prompts.length===1?'print(4)':block);},
      execute:async({inputs,order})=>{
        orders.push(order);
        return inputs.map(s=>({status:0,stdout:prompts.length===1?'4':regress?'1':String(s.length)}));
      }});
    assert.deepEqual(orders,[[0,1,2],[2,0,1]]);
    assert.equal(result.selected,regress?0:1);
    assert.match(prompts[1],/stdout line 1 expected "1" got "4"/);
    assert.deepEqual(result.events.map(e=>e.state),['draft','check','focus','replace','regression','select']);
  }
});

test('missing runtime never consumes a repair',async()=>{
  for (const error of ['ENOENT','ENOTDIR','EACCES']) {
    const result=await singleFile({mode:'steered',task,generate:async()=>stop('x'),
      execute:async()=>task.examples.map(()=>({error}))});
    assert.equal(result.reason,'blocked_environment');
    assert.equal(result.attempts.length,1);
  }
});
