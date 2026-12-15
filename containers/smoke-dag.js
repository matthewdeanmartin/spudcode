'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {singleFile}=require('../src/governor/single_file');
const {prepare}=require('./managed');
const {fromJSON}=require('../bench/python-contract');

async function smoke(){
  const env=await prepare('version=1\nprofile="python"\nentry="maths.py"\nchecks=["zero","positive"]');
  const fixture=n=>({symbol:'double',unit:'from maths import double\ndef test_double():\n    assert double('+n+') == '+2*n+'\n'});
  const {task,grade}=fromJSON({filename:'maths.py',symbol:'double',specification:'Return twice n.',
    examples:[fixture(0),fixture(3)],hidden:[fixture(147)]},env.profile);
  const prompts=[];
  const result=await singleFile({task:{...task,profile:'python',ids:env.profile.checks},
    mode:'dag',execute:env.execute,generate:async p=>{
      prompts.push(p);
      return {finish:'stop',content:prompts.length===1?'marker=123\ndef double(n):\n    return n\n':'def double(n):\n    return 2*n\n'};
    }});
  assert.equal(result.reason,'improved',JSON.stringify(result.events)+result.reason);
  assert.equal(result.attempts[0].check.issue.actual,'3');
  assert.equal(result.attempts[0].check.issue.expected,'6');
  assert.ok(prompts[1].includes('Return only function'));
  assert.doesNotMatch(prompts.join(''),/147|294|marker=123/);
  const selected=result.attempts[result.selected].source;
  assert.match(selected,/^marker=123\n/);
  assert.equal((await grade(selected,env.execute)).score,1);
  console.log('Module repair, pytest evidence, immutable surrounding code and hidden isolation passed');
  const bad=await env.execute({source:selected,symbol:'double',inspect:true,replacement:'def double(m): return m\n'});
  assert.ok(bad.invalid);
  const collision=await env.execute({inspect:true,source:'a,b=1,2\nx,b=3,4\nprint(b)'});
  assert.equal(collision.binding.name,'b');
  const historical=['single-file-ten','managed-s1','managed-s3'].flatMap(name=>require('../bench/results/'+name+'.json'));
  const near=historical.filter(r=>r.attempts[0].grade?.score===8);
  assert.equal(near.length,7);
  const game=require('../bench/second-date-contract').task;
  const worker=await prepare(fs.readFileSync('bench/second-date.toml','utf8'));
  for(const row of near) {
    const r=await singleFile({task:{...game,profile:'python',ids:worker.profile.checks},mode:'dag',
      execute:worker.execute,generate:async()=>row.attempts[0].reply});
    assert.equal(r.attempts[0].check?.issue.kind,'missing_line',r.reason);
  }
  console.log('All seven near misses classified as missing lines');
}
smoke().catch(e=>{console.error(e);process.exitCode=1;});
