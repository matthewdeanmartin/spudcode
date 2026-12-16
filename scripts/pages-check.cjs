'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {preview}=require('./pages.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  const server=preview(0);
  try{
    await new Promise(resolve=>server.once('listening',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage();
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(!req.url().startsWith(origin+'/spudcode/')||req.method()!=='GET')errors.push(req.url())});
    page.on('response',r=>{if(!r.ok())errors.push(r.url())});
    await page.goto(origin+'/spudcode/');
    await page.getByText('39 / 90').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    if(process.env.SCREEN)await page.screenshot({path:process.env.SCREEN});
    const link=name=>page.getByRole('link',{name,exact:true}).click();
    await link('Models');
    await page.getByText('Eliza · 0B',{exact:true}).click();
    await page.getByRole('dialog').getByText('Cancel').click();
    await page.getByText('Eliza · 0B',{exact:true}).click();
    await page.getByText('Continue',{exact:true}).click();
    await page.getByText('Run Eliza').click();
    await page.getByText(/Stopped · (answered|failed_check|stalled|turn_budget)/).waitFor({timeout:11000});
    assert.match(await page.locator('main').innerText(),/Checks failed/);
    await link('Benchmarks');
    await page.locator('.timeline button').first().waitFor();
    assert.equal(await page.locator('.runItem').count(),30);
    await page.getByText('Missing patch anchor',{exact:false}).last().click();
    await page.getByText('Play',{exact:true}).click();
    await page.getByText('Pause',{exact:true}).click();
    await page.getByLabel('Compare with').selectOption({index:1});
    await page.locator('table').waitFor();
    await link('Projects');
    await page.locator('#new-name').fill('Kiosk demo');
    await page.getByText('Create project',{exact:true}).click();
    await page.getByText('Browse files').click();
    await page.getByText('Edit file').click();
    await page.getByLabel('Source').fill('<script>should stay text</script>');
    await page.getByText('Save edit').click();
    await page.getByText('Saved to project. Run checks again.').waitFor();
    await page.reload();
    await page.locator('.code').filter({hasText:'should stay text'}).waitFor();
    await link('Credits');
    await page.getByText('SmallCode · Doorman11991').waitFor();
    await link('Licenses');
    assert.equal(await page.locator('.credit').count(),5);
    await page.setViewportSize({width:390,height:800});
    for(const name of ['Home','Projects','Workspace','Files','Models','Benchmarks','Credits']){
      await link(name);await page.waitForTimeout(120);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390,name);
    }
    assert.deepEqual(errors,[]);
    console.log('Pages works at a project subpath. 30 runs, playback, comparison, browser storage, navigation and mobile checks passed.');
  }finally{server.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
