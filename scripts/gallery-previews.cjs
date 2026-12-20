'use strict';
// Capture only the built-in examples and synthetic first inputs.
const {chromium}=require('playwright-core');
const {items}=require('../bench/office/web/gallery');
const fixtures=require('./demos/server.cjs');
async function capture(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const server=await fixtures.start({id:'gallery'});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:1400}});
    await page.goto(server.url);
    await page.getByText('Gallery',{exact:true}).click();
    for(const item of items){
      await page.locator('article').filter({hasText:item.title}).getByText('Try working example').click();
      const frame=page.frameLocator('iframe[title="Website preview"]');
      const width=item.sample?620:480,height=Math.round(width/2);
      await page.locator('iframe[title="Website preview"]').evaluate((el,width)=>{
        el.style.cssText='width:'+width+'px;height:3000px;border:none;max-width:none';
      },width);
      await frame.locator('#result:not(:empty)').waitFor();
      const chart=item.id==='office-sales-dashboard';
      if(chart)await frame.locator('#trend').evaluate(el=>new Promise(done=>{
        const chart=window.SpudData.Chart.getChart(el);
        chart.resize();chart.update('none');requestAnimationFrame(()=>done());
      }));
      const anchor=frame.locator(chart?'#trend':'#result');
      const box=await anchor.boundingBox();
      const parent=await page.locator('iframe[title="Website preview"]').boundingBox();
      const scroll=await page.evaluate(()=>window.scrollY);
      const offsets={'office-expense-cleaner':101,'office-spending-pivot':61,'office-sales-dashboard':0,
        'office-sales-regression':105,'office-travel-claim':178,'office-invoice-editor':178};
      const offset=offsets[item.id]??height-box.height-18;
      await page.screenshot({fullPage:true,path:'ui'+item.thumbnail,clip:{x:parent.x,y:Math.round(box.y+scroll-offset),width,height}});
      await page.getByText('Back to Gallery').click();
    }
  }finally{await browser.close();server.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1});
