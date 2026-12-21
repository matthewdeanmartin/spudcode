'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {preview,checkPublicFiles}=require('./site.cjs');
async function check(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  const server=preview(0);
  try{
    await new Promise(resolve=>server.once('listening',resolve));
    const base='http://127.0.0.1:'+server.address().port+'/spudcode/';
    for(const name of ['SpudCode-1b3f21a-Windows-x64.zip','docs/model.GGUF','bin/node.exe','folder/SHA256SUMS.json']){
      assert.throws(()=>checkPublicFiles([name]),/package content/);
    }
    const plain=await browser.newPage({javaScriptEnabled:false});
    await plain.goto(base);
    const canonical='https://matthewdeanmartin.github.io/spudcode/';
    assert.equal(await plain.locator('link[rel=canonical]').getAttribute('href'),canonical);
    assert.equal(JSON.parse(await plain.locator('script[type="application/ld+json"]').textContent()).url,canonical);
    assert.match(await plain.locator('h1').innerText(),/local AI/);
    const sitemap=await (await fetch(base+'sitemap.xml')).text();
    for(const path of ['','demo.html','docs/','docs/install.html'])assert.ok(sitemap.includes('<loc>'+canonical+path+'</loc>'));
    assert.ok(!sitemap.includes('404.html'));
    const links=await plain.locator('a').evaluateAll(nodes=>[...new Set(nodes.map(a=>a.href))]);
    for(const link of links.filter(url=>url.startsWith(base))){
      const response=await fetch(link);
      assert.ok(response.ok,link);
      const hash=new URL(link).hash;
      if(hash&&!hash.startsWith('#/'))assert.ok((await response.text()).includes('id="'+hash.slice(1)+'"'),link);
    }
    for(const width of [320,390,1024,1280]){
      await plain.setViewportSize({width,height:800});
      assert.ok(await plain.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
    }
    await plain.close();
    await require('./check-agent-links.cjs')(base);
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(!r.ok())errors.push(r.url())});
    page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))errors.push(r.url())});
    await page.goto(base);
    await page.locator('.start').click();
    await page.getByRole('button',{name:'Try the website'}).waitFor();
    await page.locator('.demoHome video').evaluate(v=>v.play());
    await page.waitForFunction(()=>document.querySelector('video').currentTime>0.1);
    await page.getByText('Install SpudCode',{exact:true}).click();
    await page.locator('.vp-doc h1').filter({hasText:'Install SpudCode'}).waitFor();
    await page.goto(base+'#/home?recording=kiosk-10');
    await page.waitForURL(base+'demo.html#/home?recording=kiosk-10');
    await page.getByRole('button',{name:'See the generated website'}).waitFor();
    await page.goto(base+'demo.html');
    await page.getByText('Follow the steps').click();
    await page.locator('.vp-doc #tip').waitFor();
    const stories=require('./demos/stories.cjs'),durations=require('./demos/durations.json');
    const clips=page.locator('.vp-doc video');
    assert.equal(await clips.count(),stories.length);
    for(const story of stories){
      const video=page.locator('.vp-doc video[aria-label="'+story.title+'"]');
      assert.equal(await video.count(),1);
      const paths=await video.evaluate(async v=>{
        const image=new Image();image.src=v.poster;await image.decode();
        v.muted=true;
        await v.play();v.pause();
        return [v.src,v.poster,v.videoWidth,v.videoHeight,Math.round(v.duration)];
      });
      const path=base+'docs/media/'+story.id;
      assert.deepEqual(paths,[path+'.webm',path+'.png',1280,800,durations[story.id]]);
      assert.equal(await page.locator('.vp-doc #'+story.id).count(),1);
      assert.equal(await page.locator('.vp-doc a[download]').evaluateAll((links,url)=>links.filter(l=>l.href===url).length,path+'.webm'),1);
    }
    await page.getByRole('button',{name:'Compact',exact:true}).click();
    assert.ok((await clips.first().boundingBox()).height<=145);
    await page.setViewportSize({width:390,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByRole('button',{name:'Show all',exact:true}).click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByText('▶ Play CLI session').click();
    await page.waitForFunction(()=>document.body.innerText.includes('Restored #1'));
    assert.deepEqual(errors,[]);
    console.log('Installation, Home, '+stories.length+' walkthroughs and terminal playback passed.');
  }finally{server.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
