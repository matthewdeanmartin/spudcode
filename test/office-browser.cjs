'use strict';
const assert=require('node:assert/strict');
const {open}=require('../bench/applet-browser');
const {trial,suites,gradeFunction}=require('../bench/office/web/run');
const {gradeSite}=require('../bench/office/web/dom');
const {fixture}=require('./office-fixtures.cjs');
async function main(){
  await require('./office-picker.cjs')();
  const browser=await open();
  try{
    const queue=suites.sites.slice(),failures=[];
    async function verify(){
      while(queue.length){
        const task=queue.shift();
        const invariant=require('../bench/office/web/invariants').invariant(task.id);
        const examples=await gradeSite(browser,task,fixture(task),undefined,true,{diagnostics:true,invariant});
        assert.equal(examples.length,invariant?6:5);
        for(const c of examples.filter(c=>!c.passed))failures.push([task.id,'public',c.name,c.error]);
        const checks=await gradeSite(browser,task,fixture(task));
        assert.equal(checks.length,9);
        for(const c of checks.filter(c=>!c.passed))failures.push([task.id,c.name,c.error]);
      }
    }
    await Promise.all([verify(),verify(),verify()]);
    if(failures.length)console.log(JSON.stringify(failures,null,2));
    assert.equal(failures.length,0);
    const t=suites.sites[0];
    const broken=fixture(t);
    broken['style.css']='body{width:650px}';
    broken['app.js']='document.getElementById("result").textContent="1"';
    const bad=await gradeSite(browser,t,broken);
    assert.equal(bad[2].passed,false);
    assert.ok(bad[3].passed&&!bad[4].passed);
    assert.match(bad[4].error,/#arrive.*#result expected "3" but showed "1"/);
    const status=suites.sites.find(task=>task.id==='status-light');
    const wrong=fixture(status);
    wrong['index.html']=wrong['index.html'].replaceAll('here','available');
    const report=await gradeSite(browser,status,wrong);
    assert.match(report[1].error,/#status.*here.*available/);
    assert.match(report[5].error,/Cannot select "here".*available/);
    assert.ok(report.slice(6).every(c=>c.skipped));
    const invalid=fixture(t);invalid['app.js']='throw Error("bad script")';
    const publicChecks=await gradeSite(browser,t,invalid,undefined,true);
    assert.equal(publicChecks.length,5);
    assert.match(publicChecks[3].error,/app.js:1:\d+ bad script/);
    assert.match(bad[4].error,/First difference at character 1/);
    const pager=suites.sites.find(task=>task.id==='page-files');
    const flat=fixture(pager);
    flat['app.js']='document.getElementById("result").textContent="A B"';
    const listChecks=await gradeSite(browser,pager,flat,undefined,true);
    assert.match(listChecks[3].error,/Expected 2 li elements inside #result, found 0.*contains text/);
    const cart=fixture(suites.sites.find(task=>task.id==='stock-cart'));
    await browser.website(cart,undefined,async frame=>{
      const evidence=require('../src/spud/dom-evidence');
      assert.match(await frame.evaluate(evidence.inspect,{refs:evidence.references("document.getElementById('ghost')")}),/app.js:1 #ghost matches 0/);
      await frame.evaluate(()=>document.getElementById('add').style.pointerEvents='none');
      assert.match(await frame.evaluate(evidence.inspect,{id:'add'}),/pointer-events:none/);
      await frame.evaluate(()=>document.getElementById('add').style.removeProperty('pointer-events'));
      const probe=require('../src/spud/site-probe');
      const result=await frame.evaluate(probe,['qty=2','add','?sku']);
      assert.equal(result.ok,true);
      assert.match(result.text,/#add .*#result .*"10"/);
      assert.match(result.text,/"options":\["A","B"\]/);
      const missing=await frame.evaluate(probe,['?missing']);
      assert.equal(missing.ok,false);
      assert.match(missing.text,/Available IDs .*sku/);
      assert.match(result.text,/"font":".+?px".*"items":0,"rows":0/);
    });
    const files=fixture(t);
    const replies=[...Object.entries(files).map(([path,content])=>['write_file',{path,content}]),['run_tests',{}]];
    const model={id:'offline',connect:async()=>'offline',async chat(messages){
      assert(!JSON.stringify(messages).includes('Interaction 2'));
      const next=replies.shift();
      return {message:next?{tool_calls:[{id:'call'+replies.length,type:'function',function:{name:next[0],arguments:JSON.stringify(next[1])}}]}:{content:'Done'}};
    }};
    const row=await trial(t,model,browser);
    assert.equal(row.score,9);
    assert.equal(row.toolCalls,3);
    assert.equal(row.stopReason,'verified');
    assert.equal(replies.length,1);
    assert.equal(row.target,'site');
    const writes=Object.entries({...files,'app.js':broken['app.js']});
    writes.push(['app.js',files['app.js']],['style.css',broken['style.css']]);
    const batch=await trial(t,{...model,async chat(){
      return {message:{content:writes.map(([path,content])=>'write_file('+JSON.stringify({path,content})+')').join('\n')}};
    }},browser);
    assert.equal(batch.stopReason,'verified');
    assert.equal(batch.score,9);
    assert.equal(batch.toolCalls,4);
    const autos=batch.events.filter(e=>e.automaticCheck).map(e=>e.automaticCheck);
    assert.deepEqual(autos.map(c=>c.ok),[false,true]);
    assert.match(autos[0].text,/expected "2" but showed "1"/);
    const page=await browser.create('web');
    try{
      const task=suites.functions.find(t=>t.id==='cash-low');
      const checks=await gradeFunction(task,{'app.js':'const main='+task.solve.toString()},page.execute);
      assert.ok(checks.every(c=>c.passed));
      const values=await page.execute({source:'function main(){return [NaN,Infinity,undefined,null]}',inputs:[1]});
      assert.deepEqual(values,[[NaN,Infinity,undefined,null]]);
    }finally{await page.close()}
    console.log('All 50 site fixtures, negative controls, tool session and worker checks passed.');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
