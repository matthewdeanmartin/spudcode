'use strict';
// Regrade frozen submissions locally. No provider or model calls.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const tasks=require('./tasks.json'),supplement=require('./supplement');
const {equal}=require('../../ui/applets');
const {open}=require('../applet-browser');
const {costOf}=require('../../src/spud/metrics');
const root=path.resolve(__dirname,'../../.smallcode/benchmarks');

async function review(batch){
  assert.match(batch,/^office-liquid-[a-zA-Z0-9]+$/);
  const out=path.join(root,'spud-applets-web-'+batch);
  const results=[];
  const browser=await open();
  try{
    for(const task of tasks)for(const attempt of [1,2]){
      const file=task.id+'-'+attempt+'.json';
      const r=JSON.parse(fs.readFileSync(path.join(root,batch,file),'utf8'));
      assert.equal(r.task,task.id);
      assert.equal(r.attempt,attempt);
      assert.equal(r.model,'liquid/lfm-3-1.7b');
      assert.deepEqual(r.checkpoint.runtime.spec,{prompt:task.prompt,examples:[task.example]});
      assert.equal(r.files['app.js'],r.source);
      const cases=[task.example,...task.hidden,...supplement[task.id]];
      assert.equal(cases.length,9);
      const checks=[],page=await browser.create('web');
      try{
        for(const [i,[input,expected]] of cases.entries()){
          const name=i===0?'Public example':i<=5?'Hidden '+i:'Supplement '+(i-5);
          const check={name,input,expected,passed:false};
          if(r.changed)try{
            const [actual]=await page.execute({source:r.source,inputs:[input]});
            if(typeof actual==='number'&&!Number.isFinite(actual))check.nonFinite=String(actual);
            else check.actual=actual;
            check.passed=equal(actual,expected);
          }catch(e){check.error=e.message.slice(0,400)}
          checks.push(check);
        }
      }finally{await page.close()}
      assert.deepEqual(checks.slice(0,6).map(c=>c.passed),r.checks.map(c=>c.passed),file);
      const score=checks.filter(c=>c.passed).length;
      const row={...r,schemaVersion:2,app:'office-'+task.id,task:'custom',officeTask:task.id,
        mode:'applet',shell:'tools',campaign:'Office · Liquid 1.7B · attempt '+attempt,
        toolCalls:r.calls,stopReason:r.reason,rubric:'office-replay-v1',score,cost:costOf(r.trace),
        details:{checks,summary:score+'/9 · '+task.title}};
      results.push([file,row]);
      if(score!==9)console.log(file,score,checks.filter(c=>!c.passed));
    }
  }finally{await browser.close()}
  fs.mkdirSync(out);
  for(const [file,row] of results)fs.writeFileSync(path.join(out,file),JSON.stringify(row),{flag:'wx',mode:0o600});
  console.log(out,results.length);
}
if(require.main===module)review(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
