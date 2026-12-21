'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fixtures=require('../scripts/demos/server.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const server=await fixtures.start({id:'unguided'});
  const page=await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(server.url);
    await page.getByText('Benchmark Studio',{exact:true}).first().click();
    const name=page.getByLabel('Project name',{exact:true});
    await name.fill('Twice');
    await page.getByLabel('Expected output 1').fill('4');
    await page.getByText('Duplicate',{exact:true}).click();
    await page.reload();
    await name.waitFor();
    assert.equal(await name.inputValue(),'Twice copy');
    const input=page.getByLabel('Import bench');
    await input.setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{}')});
    await page.getByText(/Choose a version/).waitFor();
    assert.equal(await name.inputValue(),'Twice copy');
    await page.getByLabel('Submission source').fill('function main(n){return 2*n}');
    await page.getByLabel('Plausible wrong variant').fill('function main(n){return n+n}');
    await page.getByText('Validate bench').click();
    await page.getByText(/Add a case that exposes/).waitFor();
    await page.getByLabel('Plausible wrong variant').fill('function main(n){return n+2}');
    await page.getByText('Validate bench').click();
    await page.getByText('Wrong variant · 1 of 2 passed').waitFor();
    await page.getByText('Find counterexample').click();
    await page.getByText('Add proposed example').waitFor();
    assert.equal(await page.getByLabel('Expected output 3').count(),0);
    await page.getByLabel(/Private checks/).setInputFiles({name:'private.json',mimeType:'application/json',buffer:Buffer.from('[[71234,142468],[-2,-4]]')});
    await page.getByText('Run private checks').click();
    await page.getByText('2 of 2 private checks passed.').waitFor();
    assert.ok(!await page.evaluate(()=>JSON.stringify(localStorage).includes('71234')));
    const [file]=await Promise.all([page.waitForEvent('download'),page.getByText('Export bench',{exact:true}).click()]);
    assert.ok(!require('fs').readFileSync(await file.path(),'utf8').includes('71234'));
    await page.getByText('New bench',{exact:true}).click();
    await input.setInputFiles(await file.path());
    await page.waitForFunction(()=>document.querySelector('input[maxlength="60"]')?.value==='Twice copy');
    await page.getByText('Publish locally').click();
    await page.getByText('Published version 1 to the local library.').waitFor();
    await page.getByText('Open in new project',{exact:true}).click();
    await page.locator('#task').waitFor();
    assert.deepEqual(await page.evaluate(async()=>(await api('state')).runtime.spec.examples),[[2,4],[-1,-2]]);
    assert.deepEqual(errors,[]);
  }catch(e){console.error(errors,(await page.locator('body').innerText()).slice(-700));throw e}
  finally{server.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
