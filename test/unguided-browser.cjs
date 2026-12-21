'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const fixtures=require('../scripts/demos/server.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const server=await fixtures.start({id:'unguided'});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(server.url);
    await page.getByRole('navigation',{name:'Main'}).waitFor();
    await page.getByRole('heading',{name:'What would you like to build?'}).waitFor({timeout:5000});
    await page.evaluate(async()=>{
      await api('switch',{name:'Probe',id:'applet-web',workflow:'agent'});
      await refreshContext();
      go('workspace');
    });
    const picker=page.getByLabel('Workflow',{exact:true});
    await picker.waitFor();
    assert.equal(await picker.inputValue(),'agent');
    await page.getByRole('button',{name:'About workflows'}).click();
    await page.getByRole('dialog',{name:'Choose a workflow'}).waitFor();
    await page.keyboard.press('Escape');
    await picker.selectOption('agent-scripts');
    await page.waitForFunction(()=>api('state').then(s=>s.strategy==='agent-scripts'));
    await page.getByLabel('Ralph loop',{exact:true}).check({timeout:5000});
    await page.getByLabel('Total tries').fill('0');
    await page.locator('#task').fill('test');
    assert.ok(await page.getByRole('button',{name:'Send task'}).isDisabled());
    await page.getByLabel('Total tries').fill('2');
    await page.getByLabel('Minutes per try').fill('1');
    await page.locator('#task').fill('Check a calculation and update the function.');
    await page.getByRole('button',{name:'Send task'}).click();
    await page.getByText('Ready for review.',{exact:true}).first().waitFor({timeout:20000});
    const {events}=await page.evaluate(()=>api('state'));
    const script=events.find(e=>e.kind==='tool'&&e.name==='run_js');
    assert.ok(script?.ok&&script.text.includes('42'),JSON.stringify(events.map(e=>[e.kind,e.name,e.text,e.reason])));
    assert.ok(events.some(e=>e.kind==='check'&&e.ok&&e.final));
    assert.equal(events.filter(e=>e.kind==='attempt').length,1);
    const deepLink=page.url();
    assert.match(deepLink,/#\/workspace\/Probe\/1/);
    await page.goto(new URL('/',deepLink).href);
    await page.getByRole('heading',{name:'What would you like to build?'}).waitFor({timeout:5000});
    assert.equal(await page.evaluate(()=>scrollY),0);
    await page.goto(deepLink);
    await page.locator('#task').waitFor({timeout:5000});
    assert.equal(await page.getByLabel('Follow',{exact:true}).isChecked(),false);
    assert.equal(await page.evaluate(()=>scrollY),0);
    await page.getByText('Jump to latest',{exact:true}).click();
    assert.ok(await page.evaluate(()=>scrollY>0));
    assert.deepEqual(errors,[]);
    console.log('Workflow picker, sandbox script and final check passed');
  }catch(e){console.error(errors,(await page.locator('body').innerText()).slice(-1200));throw e}
  finally{await browser.close();server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
