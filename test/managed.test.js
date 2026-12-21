'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {resolve,brief}=require('../src/managed/profiles');
const manifest='version=1\nprofile="python"\nentry="answer.py"\nchecks=["one"]';

test('managed brief is deterministic and omits host details',()=>{
  const a=resolve(manifest);
  assert.equal(a.runner,'pytest');
  assert.equal(brief(a,'3.11'),brief(resolve('# job\n'+manifest),'3.11'));
  assert.ok(brief(a,'3.11').length<180);
  assert.doesNotMatch(brief(a,'3.11'),/docker|pytest|pip|C:\\/);
});
test('configuration fails closed on untrusted selections',()=>{
  for (const extra of ['runner="shell"','command="x"','image="foreign"','version=2'])
    assert.throws(()=>resolve(manifest+'\n'+extra));
  for (const entry of ['../a.py','-v.py','a.txt','a.py/other.py'])
    assert.throws(()=>resolve(manifest.replace('answer.py',entry)));
  assert.throws(()=>resolve(manifest,'javascript'));
  assert.throws(()=>resolve(manifest.replace('python','unknown')));
  assert.throws(()=>resolve(manifest.replace('"one"','"a","a"')));
});
test('all profiles classify required checks consistently',async()=>{
  const {verify}=require('../src/managed/checks');
  const templates=require('../src/spud/legacy-starters');
  for(const [profile,t] of Object.entries(templates)){
    const p=resolve('version=1\nprofile="'+profile+'"\nentry="'+t.entry+'"\nchecks=["a"]');
    const env={profile:p,metrics:[]};
    const fixtures={a:{input:'one',expected:'ok'}};
    assert.equal((await verify(env,t.source,{})).results[0].kind,'missing');
    for (const [kind,out] of Object.entries({
      pass:{status:0,stdout:'ok\n'},wrong:{status:0,stdout:'bad'},
      timeout:{error:'ETIMEDOUT'},error:{status:1},syntax:{diagnostic:'invalid'}
    })){
      env.execute=async()=>[out];
      const r=await verify(env,t.source,fixtures);
      assert.equal(r.passed,kind==='pass');
      assert.equal(r.results[0].kind,kind);
    }
  }
});
test('transcript reports retain managed worker timeout codes',()=>{
  const grader=require('../bench/check-dating');
  const runs=grader.inputs().map(()=>({status:null,stdout:'',error:'ETIMEDOUT'}));
  const details=grader.gradeTranscripts('test',runs);
  assert.ok(details.checks.every(c=>!c.passed && c.error==='ETIMEDOUT'));
});
