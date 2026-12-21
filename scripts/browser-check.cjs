'use strict';
// Optional external Playwright installation, kept out of the product dependencies.
const {chromium}=require('playwright-core');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
const assert=require('node:assert/strict');
async function main(){
  const tool=(name,args)=>({tool_calls:[{id:'call',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
  const script=[tool('write_file',{path:'hello.py',content:'import spud_missing'}),tool('run',{path:'hello.py'}),
    tool('patch',{path:'hello.py',old_str:'import spud_missing',new_str:'print("Hello")'}),
    tool('run',{path:'hello.py'}),{content:'Checked in Docker.'}];
  const model={id:'demo',endpoint:'fixture',models:async()=>['demo'],connect:async()=>'demo',
    chat:async(m,t,signal)=>script.length?{message:script.shift()}:
      new Promise((_,fail)=>signal.addEventListener('abort',()=>fail(Error())))};
  const tools=await toolbox({mode:'sandbox'});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  let link;
  const app=await listen({launch:url=>{link=url},tools,model,mode:'sandbox'});
  try{
    const page=await (await browser.newContext()).newPage();
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(app.url);
    await page.getByText('Ready',{exact:true}).waitFor();
    const other=await page.context().newPage();
    const {origin}=new URL(app.url);
    await other.goto(origin+'/#/projects');
    await other.getByText(/preview has no project library/).waitFor();
    await other.getByRole('link',{name:'Benchmarks',exact:true}).click();
    await other.getByRole('button',{name:'Import trace…'}).waitFor();
    await other.getByRole('button',{name:'About benchmark playback'}).focus();
    await other.getByRole('tooltip').getByText(/Playback works/).waitFor();
    await other.keyboard.press('Escape');
    assert.equal(await other.getByRole('tooltip').count(),0);
    const trace=other.getByLabel('Private trace',{exact:true});
    await trace.setInputFiles(process.env.SPUD_TRACE||{name:'fixture.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({events:[{kind:'tool',seq:28,at:1,text:'beforeEach is not defined'}]}))});
    await other.getByRole('button',{name:'Raw events'}).click();
    await other.locator('.sessionViewer input[type=search]').fill('beforeEach is not defined');
    await other.locator('.sessionViewer article').filter({hasText:'beforeEach is not defined'}).first().waitFor();
    await other.getByText(/Temporary import/).waitFor();
    await other.reload();
    await other.getByText('Open session JSON').waitFor();
    assert.equal(await other.locator('.sessionViewer').count(),0);
    const previousModels=model.models;
    model.models=async()=>{throw Error('Provider fixture offline')};
    await other.getByRole('link',{name:'Settings',exact:true}).click();
    await other.getByText('Provider fixture offline',{exact:true}).waitFor();
    const settings=other.locator('.preferences aside');
    const top=(await settings.boundingBox()).y;
    await settings.getByText('Privacy',{exact:true}).click();
    await other.getByText(/X-ray can include private prompts/).waitFor();
    assert.equal(await other.getByText('Provider fixture offline',{exact:true}).count(),0);
    assert.equal((await settings.boundingBox()).y,top);
    await other.getByRole('link',{name:'Benchmarks',exact:true}).click();
    await other.locator('.runItem').first().waitFor();
    assert.ok(await other.locator('.historyFilters').getByLabel('Model').locator('option').count()>1);
    assert.equal(await other.getByText('Start benchmark').count(),0);
    await other.getByRole('link',{name:'New Benchmark Run'}).click();
    await other.getByText('Provider settings',{exact:true}).waitFor();
    assert.equal(await other.locator('.historyFilters').getByLabel('Model').count(),0);
    model.models=previousModels;
    await other.getByText('Retry',{exact:true}).click();
    await other.waitForFunction(()=>document.querySelector('.chooser [aria-label=Model]')?.value==='demo');
    await other.close();
    const guest=await browser.newPage();
    await guest.goto(origin+'/#/bench');
    await guest.getByText('Open connected tab').click();
    await guest.getByText(/Check your default browser/).waitFor();
    assert.ok(link&&link!==app.url);
    await guest.goto('about:blank');
    await guest.goto(link);
    await guest.getByText('Ready',{exact:true}).waitFor();
    await guest.reload();
    await guest.getByText('Ready',{exact:true}).waitFor();
    await guest.close();
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').length),3);
    if(process.env.SPUD_PREVIEW)await page.screenshot({path:process.env.SPUD_PREVIEW});
    await page.locator('textarea').fill('Create, run and repair');
    await page.getByText('Send task').click();
    await page.getByText('Checked in Docker.').waitFor();
    assert.match(await page.locator('.log').innerText(),/ModuleNotFoundError/);
    await page.locator('.sessionbar').getByText('X-ray',{exact:true}).click();
    await page.getByLabel('Event type').selectOption('execution');
    await page.locator('.xray .traceEvent').first().waitFor();
    await page.getByText('Close X-ray').click();
    await page.locator('.meta button.usa-accordion__button').evaluate(b=>{if(b.getAttribute('aria-expanded')==='false')b.click()});
    await page.locator('.filename').click();
    await page.locator('dialog pre').filter({hasText:'print('}).waitFor();
    assert.equal(await page.locator('dialog pre').innerText(),'print("Hello")');
    await page.getByText('Close',{exact:true}).click();
    await page.getByText('Revision history').click();
    await page.getByText('Compare',{exact:true}).first().click();
    await page.locator('dialog pre').filter({hasText:'Added hello.py'}).waitFor();
    await page.getByText('Close',{exact:true}).click();
    await page.getByText('Undo last change').click();
    await page.getByText('Files you create will appear here.').waitFor();
    await page.locator('textarea').fill('Cancel this turn');
    await page.getByText('Send task').click();
    await page.getByText('Stop',{exact:true}).click();
    await page.getByText('Turn ended · cancelled').waitFor();
    for(const width of [390,1366]){
      await page.setViewportSize({width,height:768});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'No horizontal overflow including reserved scrollbar');
    }
    const fresh=await listen({tools:await toolbox({mode:'sandbox'}),model,mode:'sandbox'});
    try{
      await page.goto(fresh.url);
      await page.locator('#template').selectOption('browser');
      await page.getByText('Review starter files and checks').click();
      await page.getByText('src/main.mjs',{exact:true}).first().click();
      await page.getByText('Create project').click();
      const workflow=page.getByLabel('Workflow',{exact:true});
      await page.getByText('Run checks').waitFor();
      await workflow.selectOption('tdd');
      await page.waitForFunction(()=>context.value.strategy==='tdd');
      await page.reload();
      await page.waitForFunction(()=>document.querySelector('.sessionbar select')?.value==='tdd');
      await workflow.selectOption('guided');
      await page.waitForFunction(()=>context.value.strategy==='guided');
      await page.getByText('Run checks').click();
      await page.getByText('Scaffold ready',{exact:true}).waitFor();
      await page.locator('.meta button.usa-accordion__button').evaluate(b=>{if(b.getAttribute('aria-expanded')==='false')b.click()});
      assert.equal(await page.locator('.filename').count(),4);
      await page.locator('.filename').filter({hasText:'src/main.mjs'}).click();
      await page.locator('dialog pre').filter({hasText:'app.mjs'}).waitFor();
    }finally{fresh.close()}
    const demo=await listen({tools:await toolbox({mode:'sandbox',template:'browser'}),
      model:require('./demo-project.cjs').demoModel(),mode:'sandbox'});
    try{
      await page.goto(demo.url);
      await page.getByText('Start walkthrough').click();
      await page.getByText('Checks passed',{exact:true}).waitFor();
      await page.locator('.recover').first().waitFor();
      await page.getByText('Revision history').click();
      await page.getByText('Undo last change').click();
      await page.getByText(/Restored #1/).first().waitFor();
    }finally{demo.close()}
    assert.deepEqual(errors,[]);
    console.log('Vue: edit, Docker failure, repair, inspect, cancel, responsive layout, template review and gates passed');
  }finally{app.close();await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
