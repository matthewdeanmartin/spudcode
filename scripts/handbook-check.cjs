'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
const {handbook}=require('../ui/routes');
async function check(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  const app=await listen({library:{root:process.cwd(),list:()=>[]},tools:await toolbox({mode:'workspace'}),mode:'workspace',
    model:{id:'fixture',endpoint:'fixture',models:async()=>['fixture']}});
  try{
    const origin=new URL(app.url).origin;
    await require('./check-agent-links.cjs')(origin+'/');
    const page=await browser.newPage({serviceWorkers:'block'});
    const errors=[];
    page.setDefaultTimeout(16000);
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(new URL(url).origin===origin)return route.continue();
      errors.push(url);
      return route.abort();
    });
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
    await page.goto(app.url);
    await page.locator('a[href="#/help"]').first().click();
    await page.getByText('Search all guides',{exact:true}).click();
    await page.locator('.vp-doc h1').waitFor();
    await page.waitForLoadState('load');
    await page.getByRole('button',{name:'Search handbook'}).click();
    const input=page.locator('#localsearch-input');
    for(const [query,target] of [['quarter-hour','advanced'],['prerequisites','help-glossary']]){
      await input.fill(query);
      await page.locator('.VPLocalSearchBox a[href*="'+target+'"]').first().waitFor();
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await input.waitFor();
    await page.keyboard.press('Escape');
    await page.getByText('Back to SpudCode',{exact:true}).first().click();
    await page.locator('.helpGuide').waitFor();
    const pages=['index',...Object.values(handbook).flatMap(Object.keys)];
    await page.setViewportSize({width:390,height:800});
    for(const id of pages){
      await page.goto(origin+'/docs/'+id+'.html');
      await page.locator('.vp-doc h1').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' overflows');
    }
    await page.goto(origin+'/docs/tour.html');
    await page.locator('.vp-doc video').first().evaluate(async v=>{v.muted=true;await v.play();v.pause()});
    await page.getByText('▶ Play CLI session').click();
    await page.waitForFunction(()=>document.body.innerText.includes('Restored #1'));
    assert.deepEqual([...new Set(errors)],[]);
    console.log(pages.length+' pages, local search, return to Help, video and CLI playback passed with external requests blocked.');
  }finally{app.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
