'use strict';
// An isolated example task with provider timing, no live inference.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {listen}=require('../src/spud/web');
const {Library}=require('../src/spud/library');
const {toolbox}=require('../src/spud/tools');

async function main(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-session-browser-'));
  const library=new Library(root);
  let respond;
  const model={id:'fixture',models:()=>['fixture'],connect:()=> 'fixture',chat:()=>new Promise(resolve=>{
    respond=()=>resolve({message:{content:'Plan complete'},usage:{completion_tokens:32},decodeTps:27.65});
  })};
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
  const app=await listen({model,mode:'workspace',tools:await toolbox({mode:'workspace'}),library});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(9000);
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    await page.goto(app.url);
    await click('Write a script to list files by size.');
    await click('Send task');
    await page.getByText(/Waiting for model ·/).waitFor();
    assert.match(page.url(),/#\/workspace\/~\//);
    respond();
    await page.getByText('Plan complete').waitFor();
    assert.match(await page.locator('.timing').innerText(),/32 output tokens/);
    assert.match(await page.locator('.timing').innerText(),/tokens\/s effective/);
    await click('Show all');
    await page.getByText(/Model call 1/).waitFor();
    await click('Compact');
    assert.equal(await page.locator('.log details').count(),0);
    await click('Open viewer');
    await page.locator('.sessionViewer').getByText('Plan complete').waitFor();
    await click('Statistics');
    await page.locator('.sessionViewer').getByText('32',{exact:true}).waitFor();
    await page.getByRole('link',{name:'Workspace',exact:true}).click();
    await click('X-ray');
    await page.locator('.xray pre').first().waitFor();
    assert.equal(await page.locator('.xray details').count(),0);
    assert.ok(await page.locator('.xray pre').count()>1);
    await page.locator('.xray').getByText('Compact',{exact:true}).click();
    assert.equal(await page.locator('.xray pre').count(),0);
    await click('Close X-ray');
    await page.getByRole('link',{name:'Projects',exact:true}).click();
    await click('Export session');
    let json;
    for(const label of ['Download X-ray JSON','Download Markdown']){
      const [file]=await Promise.all([page.waitForEvent('download'),click(label)]);
      const output=fs.readFileSync(await file.path(),'utf8');
      assert.match(output,/Plan complete/);
      if(label.endsWith('JSON')){json=output;assert.equal(JSON.parse(output).events[0].kind,'task')}
      assert.ok(!output.includes(new URL(app.url).hash.slice(1)));
    }
    await click('Close');
    await click('Save to project');
    await page.getByLabel('New project name').fill('Example one');
    await click('Save project');
    await page.waitForURL(/workspace\/Example%20one\/1/);
    const saved=page.url();
    assert.ok(!saved.includes(new URL(app.url).hash.slice(1)));
    await page.reload();
    await page.getByText('Plan complete').waitFor();
    page.once('dialog',d=>d.accept('Follow-up'));
    await click('New session');
    await page.waitForURL(/workspace\/Example%20one\/2/);
    await page.goto(saved);
    await page.getByText('Plan complete').waitFor();
    assert.equal(library.read('Example one').threads.active,2);
    await click('Continue in workspace');
    await page.locator('.log').getByText('Plan complete').waitFor();
    assert.equal(library.read('Example one').threads.active,1);
    assert.ok(await page.locator('details').count()<=3);
    for(const width of [390,1366]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    }
    if(process.env.SPUD_SESSION_PREVIEW)await page.screenshot({path:process.env.SPUD_SESSION_PREVIEW});
    await page.getByText('Manage sessions and transcripts').click();
    await page.getByLabel('Import session JSON').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:Buffer.from(json)});
    await page.getByText(/Imported transcript/).waitFor();
    assert.equal(library.read('Example one').threads.active,3);
    assert.deepEqual(errors,[]);
    console.log('Example, live model time, details, downloads, save, session links and resume passed.');
  }finally{app.close();await browser.close();fs.rmSync(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
