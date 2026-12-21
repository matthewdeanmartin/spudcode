'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {unzipSync}=require('fflate');
async function run(){
  const pack=require('../src/spud/python-export')({task:'custom',target:'python',
    files:{'app.py':'def main(n):\n    while n==3: pass\n    return n*2'},spec:{prompt:'Double',examples:[[1,2]]}});
  const entries=unzipSync(Buffer.from(pack,'base64'));
  assert.ok(!Object.keys(entries).some(k=>k.endsWith('.py')));
  const server=await require('../src/spud/applet-assets').listen((req,res)=>{
    const name=req.url.slice('/apps/demo/'.length);
    if(!req.url.startsWith('/apps/demo/')||!Object.hasOwn(entries,name))return res.writeHead(404).end();
    const type=name.endsWith('.js')?'text/javascript':name.endsWith('.wasm')?'application/wasm':name.endsWith('.html')?'text/html':'application/octet-stream';
    res.writeHead(200,{'Content-Type':type}).end(entries[name]);
  });
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  try{
    const page=await browser.newPage();
    const external=[];
    await page.route('**/*',route=>{
      if(route.request().url().startsWith(server.origin+'/'))return route.continue();
      external.push(route.request().url());return route.abort();
    });
    await page.goto(server.origin+'/apps/demo/index.html');
    await page.locator('#file').setInputFiles({name:'n.json',mimeType:'application/json',buffer:Buffer.from('21')});
    await page.waitForFunction(()=>document.getElementById('input').value==='21');
    await page.locator('#run').click();
    await page.getByText('42',{exact:true}).waitFor({timeout:90000});
    await page.locator('#input').fill('3');
    await page.locator('#run').click();
    await page.locator('#stop').click();
    await page.getByText('Stopped',{exact:true}).waitFor();
    assert.deepEqual(external,[]);
    console.log('Nested static Python export, JSON input and stop passed');
  }finally{server.close();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
