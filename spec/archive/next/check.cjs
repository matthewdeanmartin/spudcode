'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {serve}=require('./serve.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  const server=serve(0);
  try{
    await new Promise(resolve=>server.once('listening',resolve));
    const page=await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.locator('h1').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const count=await page.locator('header option').count();
    assert.equal(count,13);
    for(const width of [1280,390]){
      await page.setViewportSize({width,height:720});
      for(let i=1;i<=count;i++){
        await page.locator('header select').selectOption(String(i-1));
        await page.waitForFunction(i=>Number(document.querySelector('progress').value)===i,i);
        const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
        assert.equal(dims[0],width,'Overflow on slide '+i);
        if(width===1280&&dims[1]>720)console.log('Scroll',i,dims[1]);
        if(i===1&&width===1280&&process.env.DECK_SCREEN)await page.screenshot({path:process.env.DECK_SCREEN});
      }
    }
    await page.locator('header select').blur();
    await page.keyboard.press('Home');
    await page.locator('h1').filter({hasText:'What works today'}).waitFor();
    await page.locator('header select').selectOption('3');
    await page.getByLabel('Post title').fill('New post');
    await page.getByLabel('Post body').fill('Hello');
    await page.getByText('Publish',{exact:true}).click();
    await page.getByLabel('Your name').fill('Alex');
    await page.getByLabel('Comment').fill('<b>Text</b>');
    await page.getByText('Reply',{exact:true}).click();
    await page.reload();
    await page.locator('article').getByText('<b>Text</b>',{exact:false}).waitFor();
    await page.locator('.board select').selectOption('1');
    assert.doesNotMatch(await page.locator('article').innerText(),/Alex/);
    await page.getByText('Reset demo').click();
    await page.waitForFunction(()=>document.querySelectorAll('.board option').length===1);
    await page.locator('header select').selectOption('10');
    await page.locator('.buttons button').nth(2).click();
    assert.match(await page.locator('article').innerText(),/read-only/);
    assert.deepEqual(errors,[]);
    console.log('13 slides, desktop and phone, kiosk save/reload/reset and Git comparison passed');
  }finally{server.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
