'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {Router}=require('../src/spud/router');
const {LocalModel}=require('../src/spud/model');
async function main(){
  let calls=0;
  const router=new Router({},async(url,init)=>{
    if(url.endsWith('/key'))return Response.json({data:{limit:5,limit_remaining:4.75,usage:.25}});
    if(url.endsWith('/models'))return Response.json({data:[{id:'garden/pear',supported_parameters:['tools']}]});
    assert.ok(url.endsWith('/chat/completions'));
    const body=JSON.parse(init.body);
    assert.equal(body.messages.length,1);assert.equal(body.max_tokens,512);
    const args={path:'settings.json',content:JSON.stringify({title:calls===1?'Orders':'Orders (3)'})};
    const message=calls++?{tool_calls:[{function:{name:'write_file',arguments:JSON.stringify(args)}}]}:{content:'READY'};
    return Response.json({choices:[{message}],usage:{completion_tokens:5,cost:.01}});
  });
  let workspace;
  require('../src/spud/discovery').inventory=async()=>[];
  const local=new LocalModel('http://127.0.0.1:18800/v1');
  local.models=async()=>['garden/seed'];
  const app=await require('../src/spud/start').start({
    endpoints:{ollama:'http://127.0.0.1:11434/v1'},scan:async()=>null,routerFactory:()=>router,
    open:async()=>workspace=await require('../src/spud/applet-web').browserLibrary({model:local,router})
  });
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    const origin=new URL(app.url).origin;
    await page.route('**/*',route=>[origin,workspace&&new URL(workspace.url).origin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
    await page.goto(app.url);
    await page.getByLabel('Provider',{exact:true}).selectOption('openrouter');
    await page.getByRole('button',{name:'Use OpenRouter'}).click();
    await page.waitForURL('**/#/settings/models?service=openrouter');
    const secret='synthetic-credential-for-testing';
    await page.getByLabel('Existing API key').fill(secret);
    await page.getByText('Use API key',{exact:true}).click();
    await page.getByText(/4.7500 remaining/).waitFor();
    const button=name=>page.getByRole('button',{name,exact:true});
    await button('Check model readiness').click();
    assert.equal(calls,0);
    await button('Run paid check').click();
    await page.getByText(/Correction passed/).waitFor();
    assert.equal(calls,3);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.ok(!(await page.evaluate(()=>document.body.innerHTML+JSON.stringify(localStorage))).includes(secret));
    await page.getByLabel('Provider',{exact:true}).selectOption('local');
    await page.getByLabel('Model source').selectOption('disk');
    await page.getByLabel('Full path to a trusted GGUF file').waitFor();
    await button('Menu').click();
    await page.getByRole('link',{name:'Home',exact:true}).click();
    await page.getByText('What would you like to build?').waitFor();
    assert.equal(await page.locator('.featuredRun').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Settings, credential validation, paid consent, sandbox checks, mobile layout and installed Home passed.');
  }finally{await browser.close();app.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
