'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {preview}=require('./site.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  const server=preview(0);
  try{
    await new Promise(resolve=>server.once('listening',resolve));
    const base='http://127.0.0.1:'+server.address().port+'/spudcode/';
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(!r.ok())errors.push(r.url())});
    page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))errors.push(r.url())});
    await page.goto(base);
    await page.getByText('Why a kiosk run fell from 9 to 1').click();
    await page.locator('.vp-doc table').waitFor();
    await page.goto(base);
    await page.getByText('Read the guide').click();
    await page.getByText('Watch a run',{exact:true}).first().click();
    await page.locator('video').waitFor();
    await page.evaluate(()=>document.querySelector('video').play());
    await page.waitForFunction(()=>document.querySelector('video').currentTime>0.1);
    await page.getByText('▶ Play CLI session').click();
    await page.waitForFunction(()=>document.body.innerText.includes('Restored #1'));
    for(const img of await page.locator('article img,.vp-doc img').all()){
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(i=>i.decode());
    }
    assert.equal(await page.locator('.vp-doc img').count(),5);
    assert.deepEqual(errors,[]);
    console.log('Guide navigation, screenshots, WebM and asciicast playback passed.');
  }finally{server.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
