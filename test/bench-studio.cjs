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
    await page.getByText('Bench Studio',{exact:true}).first().click();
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
    const [file]=await Promise.all([page.waitForEvent('download'),page.getByText('Export bench',{exact:true}).click()]);
    await page.getByText('New bench',{exact:true}).click();
    await input.setInputFiles(await file.path());
    await page.waitForFunction(()=>document.querySelector('input[maxlength="60"]')?.value==='Twice copy');
    await page.getByText('Open in new project',{exact:true}).click();
    await page.locator('#task').waitFor();
    assert.deepEqual(await page.evaluate(async()=>(await api('state')).runtime.spec.examples),[[2,4],[-1,-2]]);
    assert.deepEqual(errors,[]);
  }catch(e){console.error(errors,(await page.locator('body').innerText()).slice(-700));throw e}
  finally{server.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
