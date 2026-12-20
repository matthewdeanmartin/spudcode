'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const fixtures=require('../scripts/demos/server.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const server=await fixtures.start({id:'gallery'});
  const page=await browser.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=text=>page.getByText(text,{exact:true}).first().click();
  const frame=page.frameLocator('iframe[title="Website preview"]');
  const filter=value=>page.getByLabel('Minimum score').selectOption(value);
  try{
    await page.goto(server.url);
    await click('Gallery');
    await page.getByText('8 of 8 apps').waitFor();
    await page.locator('.galleryThumbnail').first().evaluate(image=>image.decode());
    await filter('perfect');
    await page.getByText('0 of 8 apps').waitFor();
    await filter('all');
    await click('Try working example');
    await frame.getByText(/4 input rows.*1 output/).waitFor();
    await frame.locator('#file').setInputFiles({name:'custom.csv',mimeType:'text/csv',
      buffer:Buffer.from('ID,Date,Department,Amount\nOwn,2026-05-01,Test,42')});
    await frame.getByText(/1 input rows.*1 output/).waitFor();
    await click('Load example data');
    await frame.getByText(/4 input rows.*1 output/).waitFor();
    await click('Back to Gallery');
    await page.locator('article').filter({hasText:'Bill splitter'}).getByText('Try working example').click();
    await frame.getByText('4,3,3').waitFor();
    await click('Back to Gallery');
    if(!process.env.CI&&!process.env.GITHUB_ACTIONS){
      await click('Generate app');
      await page.getByText('Your app',{exact:true}).waitFor();
      await frame.getByText(/4 input rows.*4 output/).waitFor();
      await click('Show working example');
      await frame.getByText(/4 input rows.*1 output/).waitFor();
      await click('Back to Gallery');
      await page.getByText(/Best \d+\/9/).waitFor();
      await filter('1');
      await page.getByText('1 of 8 apps').waitFor();
      await filter('perfect');
      await page.getByText('0 of 8 apps').waitFor();
      await filter('1');
      await page.getByText(/Best \d+\/9/).click();
      await frame.getByText(/4 input rows.*4 output/).waitFor();
      await page.getByLabel('Previous attempts').selectOption('');
      await frame.getByText(/4 input rows.*1 output/).waitFor();
      await click('Back to Gallery');
      await page.getByLabel('Model',{exact:true}).selectOption('practice-b');
      await page.getByText('0 of 8 apps').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('Gallery interactions passed');
  }catch(e){console.error(errors,await page.locator('body').innerText());throw e}
  finally{await browser.close();server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
