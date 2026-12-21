'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright-core');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
async function picker(){
  const benchmarkRoot=fs.mkdtempSync(path.join(os.tmpdir(),'office-preview-'));
  const dir=path.join(benchmarkRoot,'spud-applets-office-test');
  fs.mkdirSync(dir);
  const write=(id,record)=>fs.writeFileSync(path.join(dir,id+'.json'),JSON.stringify({
    app:'office-'+id,mode:'applet',shell:'tools',model:'offline',provider:'local',revision:'fixture',
    elapsedMs:1000,seconds:300,events:[{kind:'task',at:Date.now(),text:'Test preview'}],
    stopReason:'answered',details:{checks:[]},...record
  }));
  for(const score of [9,4])write('site-'+score,{target:'site',task:'website',score,
    files:{'index.html':'<h1>Test website</h1>','style.css':'body{color:navy}','app.js':''}});
  write('raise',{target:'web',task:'custom',score:9,files:{'app.js':'function main(data){return data.pay*2}'},
    details:{checks:[{name:'Public example',input:{pay:123},expected:246,passed:true}]}});
  const server=await listen({mode:'workspace',tools:await toolbox({mode:'workspace'}),
    benchmarkRoot,runsRoot:path.join(benchmarkRoot,'runs'),
    model:{id:'offline',models:async()=>['offline'],endpoint:'http://127.0.0.1:18800/v1'}});
  let browser;
  try{
    browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome',chromiumSandbox:true});
    const p=await browser.newPage({viewport:{width:390,height:800}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.goto(server.url);
    await p.waitForSelector('main');
    await p.evaluate(()=>{location.hash='/bench/new?app=office-desk-counter'});
    const task=p.getByLabel('Office task',{exact:true});
    await task.waitFor();
    assert.equal(await task.inputValue(),'office-desk-counter');
    assert.equal(await task.locator('option').count(),50);
    await task.selectOption('office-shift-planner');
    assert.match(await p.innerText('main'),/six interactions/);
    const editing=p.getByLabel('Editing mode',{exact:true});
    await editing.selectOption('whole-files');
    assert.match(await p.innerText('main'),/without calling tools/);
    await editing.selectOption('tools');
    await p.getByLabel('Challenge',{exact:true}).selectOption('office-data');
    assert.equal(await task.locator('option').count(),4);
    await task.selectOption('office-sales-regression');
    await p.getByText('Read the task',{exact:true}).click();
    assert.match(await p.innerText('main'),/ordinary least squares/);
    await p.getByLabel('Challenge',{exact:true}).selectOption('office-functions');
    assert.equal(await task.locator('option').count(),50);
    await task.selectOption('office-project-orders');
    assert.match(await p.innerText('main'),/eight hidden cases/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.getByLabel('Challenge',{exact:true}).selectOption('meeting');
    assert.equal(await task.count(),0);
    const open=async name=>{
      await p.evaluate(()=>{location.hash='/analytics'});
      await p.getByRole('link',{name,exact:true}).click();
    };
    await open('Passing websites');
    await p.getByText(/1 of 1 attempts passed all required checks \(100%\)/).waitFor();
    await p.getByRole('button',{name:'All attempts',exact:true}).click();
    await p.getByText(/1 of 2 attempts passed all required checks \(50%\)/).waitFor();
    await p.getByRole('button',{name:'Perfect',exact:true}).click();
    await p.getByRole('link',{name:'Open website',exact:true}).click();
    await p.frameLocator('iframe[title="Website preview"]').getByText('Test website').waitFor();
    await open('Try JavaScript functions');
    await p.getByRole('link',{name:'Try JavaScript',exact:true}).click();
    const input=p.getByLabel('Input as JSON');
    assert.equal(await input.inputValue(),'{"pay":123}');
    await input.fill('0');
    await p.getByRole('button',{name:'Reset example'}).click();
    assert.equal(await input.inputValue(),'{"pay":123}');
    await p.getByRole('button',{name:'Run artifact'}).click();
    await p.locator('.artifactOutput').getByText('246').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Installed office challenge selection passed at 390px.');
  }finally{await browser?.close();server.close();fs.rmSync(benchmarkRoot,{recursive:true,force:true})}
}
if(require.main===module)picker().catch(e=>{console.error(e);process.exitCode=1});
module.exports=picker;
