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
    await click('Start temporary workspace');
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
    await page.locator('.sessionViewer article').getByText('Plan complete').first().waitFor();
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
    assert.equal(await page.getByRole('button',{name:'New session',exact:true}).count(),2);
    await click('About new sessions');
    await page.getByRole('tooltip').filter({hasText:'current files'}).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.compose').getByRole('button',{name:'New session',exact:true}).click();
    const title=page.getByLabel('Session title');
    await title.fill('Follow-up');
    await title.press('Enter');
    await page.waitForURL(/workspace\/Example%20one\/2/);
    await page.locator('.skip').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'),'task');
    await page.fill('#task','Unsent draft');
    await page.locator('.conversations select').selectOption('1');
    await page.getByRole('dialog',{name:'Change sessions?'}).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.inputValue('#task'),'Unsent draft');
    assert.equal(await page.locator('.conversations select').inputValue(),'2');
    await click('Manage sessions and transcripts');
    await click('Rename');
    await title.fill('Review');
    await click('Save title');
    await page.getByRole('dialog').getByText('Review',{exact:true}).waitFor();
    await click('Close');
    assert.equal(await page.inputValue('#task'),'Unsent draft');
    await page.fill('#task','');
    await page.goto(saved);
    await page.getByText('Plan complete').waitFor();
    assert.equal(library.read('Example one').threads.active,2);
    await click('Continue in workspace');
    await page.locator('.log').getByText('Plan complete').waitFor();
    assert.equal(library.read('Example one').threads.active,1);
    assert.ok(await page.locator('details, .usa-accordion__button').count()<=3);
    for(const width of [390,1366]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    }
    if(process.env.SPUD_SESSION_PREVIEW)await page.screenshot({path:process.env.SPUD_SESSION_PREVIEW});
    await page.getByText('Manage sessions and transcripts').click();
    await page.getByLabel('Import session JSON').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:Buffer.from(json)});
    await page.getByText(/Imported transcript/).waitFor();
    assert.equal(library.read('Example one').threads.active,3);
    // Replay a synthetic legacy recording without sending the file to the server.
    const trap='</script><img src=x onerror="window.injected=true">';
    const rows=[
      {kind:'task',text:'Find files'},
      {kind:'response',turn:1,ms:900,message:{tool_calls:[{}, {}, {}]}},
      {kind:'usage',turn:1,output:9},
      {kind:'request',id:1,name:'write_file',args:{path:'main.py',content:'broken()'}},
      {kind:'tool',id:1,name:'write_file',target:'main.py',changed:true,ok:true,content:'broken()',text:'Saved'},
      {kind:'request',id:2,name:'run',args:{path:'main.py'}},
      {kind:'tool',id:2,name:'run',target:'main.py',exit:1,ok:false,text:'SyntaxError'},
      {kind:'request',id:3,name:'write_file',args:{path:'__tests__/test.py',content:trap}},
      {kind:'tool',id:3,name:'write_file',ok:false,target:'__tests__/test.py',text:'Use a template directory'},
      {kind:'answer',text:'Tests passed'},
      {kind:'stop',reason:'failed_check'}
    ].map((e,i)=>({...e,seq:i+1,at:1000*i}));
    await page.getByRole('button',{name:'Projects menu'}).click();
    await page.getByRole('link',{name:'Session viewer'}).click();
    await page.getByLabel('Open session JSON').setInputFiles({name:'legacy.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({events:rows,title:trap}))});
    await page.locator('.sessionViewer .verdict').getByText(/Failed/).waitFor();
    await click('Export session');
    const [mini]=await Promise.all([page.waitForEvent('download'),click('Download interactive replay')]);
    const file=path.join(root,'session.site.html');
    await mini.saveAs(file);
    const local=await browser.newPage({offline:true});
    local.setDefaultTimeout(5000);
    local.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())});
    local.on('pageerror',e=>errors.push(e.message));
    await local.goto(require('node:url').pathToFileURL(file).href);
    await local.getByRole('button',{name:'Run map',exact:true}).click();
    await local.getByText('#3 write_file').click();
    assert.match(await local.evaluate(()=>document.activeElement.innerText),/__tests__\/test.py/);
    assert.equal(await local.locator('img').count(),0);
    assert.equal(await local.evaluate(()=>!!window.injected),false);
    await local.getByRole('button',{name:'Failures'}).click();
    assert.equal(await local.locator('article').count(),2);
    await local.getByRole('button',{name:'Files'}).click();
    await local.getByRole('searchbox').fill('broken');
    assert.equal(await local.locator('article').count(),1);
    await local.getByRole('button',{name:'Statistics'}).click();
    assert.match(await local.locator('table').first().innerText(),/write_file/);
    await local.close();
    assert.deepEqual(errors,[]);
    console.log('Example, live model time, details, downloads, save, session links resume, viewer and offline interactive replay passed.');
  }finally{app.close();await browser.close();fs.rmSync(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
