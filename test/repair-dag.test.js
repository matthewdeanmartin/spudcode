'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {difference,diagnose,feedback}=require('../src/managed/feedback');
const {singleFile}=require('../src/governor/single_file');

test('align omissions and extra lines without changing strict grading',()=>{
  assert.equal(difference('x\nz','z').preserved,'z');
  assert.equal(difference('x\nz','z').kind,'missing_line');
  assert.equal(difference('abc','abc\nextra').kind,'extra_line');
  assert.equal(difference('x\ny','x\nz').kind,'wrong_value');
  assert.equal(difference('abc ','abc').kind,'wrong_value');
  assert.equal(difference('abc','abc'),null);
  assert.equal(difference('x\n'.repeat(9000),'y\n'.repeat(9000)).kind,'wrong_value');
});

test('adapters identify failures without relying on task vocabulary',()=>{
  const from=(name,stdout)=>feedback(name,'abc',{status:1,stdout,stderr:''});
  assert.equal(from('javascript','not ok 1 - add\n  expected: 5\n  actual: 6').actual,'6');
  assert.equal(from('ruby','Test#test_sum\nexpected: 5\nactual: 6').expected,'5');
  assert.equal(from('powershell',"[-] Adds\nExpected: 'a'\nBut was: 'b'").actual,"'b'");
  assert.equal(from('bash','not ok 1 delete\n# (test.bats, line 4)').location,'4');
  assert.equal(feedback('sqlite','db',{status:0,stdout:'[2]\n'},{expected:'[1]\n[2]'}).kind,'missing_line');
  assert.equal(feedback('python','a',{status:1,events:[{outcome:'failed',actual:'[]',expected:'[1]'}]}).actual,'[]');
  assert.throws(()=>feedback('python','x',{error:'ENOENT'}),/blocked/);
});

test('time out before choosing a shorter assertion and ignore unrun probes',()=>{
  const ex=['a','abc','x'].map(input=>({input}));
  assert.equal(diagnose([{kind:'wrong_value'},{kind:'timeout'},{kind:'unrun'}],ex).index,1);
  assert.equal(diagnose([{kind:'exception'},{kind:'exception'},{kind:'unrun'}],ex).index,0);
});

const task={profile:'javascript',filename:'app.mjs',ids:['a','b','c'],language:'JavaScript',
  specification:'Echo.', examples:['abc','de','f'].map(input=>({input,expected:input}))};
const pass=stdout=>({status:0,stdout});
async function run(second) {
  const prompts=[];
  const result=await singleFile({mode:'dag',task,generate:async prompt=>{
    prompts.push(prompt);
    return {finish:'stop',content:prompts.length===1?'first':second==='same'?'first':'second'};
  },execute:async({order})=>{
    if (prompts.length===1) return {runs:[pass('abc'),pass('de'),pass('')]};
    assert.deepEqual(order,[2,0,1]);
    return {runs:second};
  }});
  assert.ok(prompts.length<=2);
  return result;
}

test('reruns the target first and protects the last passing version',async()=>{
  assert.equal((await run([pass('f'),pass('abc'),pass('de')])).selected,1);
  assert.equal((await run([pass('f'),pass('bad'),pass('de')])).reason,'regression');
  assert.equal((await run('same')).reason,'unchanged');
  assert.equal((await run([pass('f'),{error:'ETIMEDOUT'},{unrun:true}])).reason,'incomplete_suite');
});
test('incomplete public contracts cannot consume a model request',async()=>{
  let calls=0;
  await assert.rejects(singleFile({mode:'dag',task:{...task,ids:[]},generate:()=>calls++}),/fixtures/);
  assert.equal(calls,0);
});
