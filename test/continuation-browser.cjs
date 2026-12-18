'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {Library}=require('../src/spud/library'),{listen}=require('../src/spud/web'),{toolbox}=require('../src/spud/tools');
async function main(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-continue-'));
  const library=new Library(root),errors=[],requests=[];
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  const p=await b.newPage({viewport:{width:1366,height:900}});
  p.setDefaultTimeout(11000);p.on('pageerror',e=>errors.push(e.message));
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const model={id:'fixture',models:async()=>['fixture'],chat:async messages=>{
    requests.push(messages);
    const type=messages[0].content.includes('Pyodide')||messages[0].content.includes('app.py')?'python':'web';
    const i=requests.length;
    if(messages.at(-1).content==='Add sales tax at ten percent.')return {message:{role:'assistant',tool_calls:[{
      type:'function',id:'tax',function:{name:'write_file',arguments:JSON.stringify({path:'app.py',content:'def main(d): return round(1.1*d[0]*d[1]*d[2]/60)'})}
    }]}};
    if(i===1||i===2)return {message:{role:'assistant',tool_calls:[{type:'function',id:'t'+i,function:{
      name:i===1?'write_file':'run_tests',arguments:JSON.stringify(i===1?{path:type==='python'?'app.py':'app.js',content:'function main(d){return d*2}'}:{})}}]}};
    return {message:{role:'assistant',content:'All finished '+i}};
  }};
  const mode=process.env.SPUD_TEST_DOCKER?'sandbox':'workspace';
  const launch=async()=>listen({model,library,mode,tools:await toolbox({mode}),tuningFile:path.join(root,'prefs','p.json')});
  let server;
  try{
    server=await launch();await p.goto(server.url);await click('New project');
    await p.locator('.typeList button').first().waitFor();
    assert.equal(await p.locator('.typeList button').count(),15);
    if(process.env.SPUD_PICKER)await p.screenshot({path:process.env.SPUD_PICKER});
    await p.getByLabel('Environment',{exact:true}).selectOption('browser');
    assert.equal(await p.locator('.typeList button').count(),5);
    for(const width of [390,1366]){
      await p.setViewportSize({width,height:900});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    }
    await p.locator('.typeList button').filter({hasText:'JavaScript function'}).click();
    await p.locator('#new-name').fill('Double');
    await click('Create project');
    await p.locator('.execution').getByText('In browser').or(p.locator('.execution').filter({hasText:'In browser'})).first().waitFor();
    await p.locator('#task').fill('Double the number.');
    await click('Send task');
    await p.getByText(/All finished 3/).first().waitFor({timeout:30000});
    assert.ok(JSON.stringify(requests[2]).includes('Public examples passed'));
    const original=library.read('Double');
    assert.equal(original.environment,'browser');
    assert.equal(original.files['app.js'],'function main(d){return d*2}');
    assert.equal(original.threads.items[0].checkpoint.history[0].content,'Double the number.');
    await click('Open viewer');await click('Continue as project');
    await p.getByLabel('New project name').fill('Followup');
    await click('Continue session');
    await p.waitForURL(/workspace\/Followup\/1/);
    await p.locator('#task').fill('Now include sales tax.');
    await click('Send task');
    await p.getByText(/All finished 4/).first().waitFor();
    assert.ok(requests[3].some(m=>m.role==='user'&&m.content==='Double the number.'));
    server.close();server=await launch();await p.goto(server.url);
    await p.locator('.recordRow').filter({hasText:'Followup'}).getByRole('button').click();
    await p.locator('#task').fill('Explain it.');await click('Send task');
    await p.getByText(/All finished 5/).first().waitFor();
    assert.ok(requests[4].some(m=>m.content==='Now include sales tax.'));
    assert.equal(library.read('Double').token,original.token);
    await click('Files and preview');
    await p.locator('.tree').getByText('app.js').click();
    await p.getByText('Edit file',{exact:true}).click();
    await p.getByLabel('Source',{exact:true}).fill('function main(d){return d*4}');
    await click('Save edit');await p.getByText(/Saved to project/).waitFor();
    assert.match(library.read('Followup').files['app.js'],/4/);
    const newProject=async (title,name)=>{
      await p.getByRole('navigation',{name:'Main'}).getByText('Projects',{exact:true}).click();
      await click('New project');
      await p.locator('.typeList button').filter({has:p.getByText(title,{exact:true})}).click();
      await p.locator('#new-name').fill(name);await click('Create project');
      await p.waitForURL(new RegExp('workspace/'+name+'/1'));
    };
    await newProject('Interactive website','Website');
    await click('Files and preview');
    await click('Edit file');
    await p.getByLabel('Source',{exact:true}).fill('<main>Browser check</main>');
    await click('Save edit');
    await p.getByText(/Saved to project/).waitFor();
    await p.getByRole('navigation',{name:'Main'}).getByText('Workspace',{exact:true}).click();
    await click('Run checks');
    await p.getByText(/Rendered page · Browser check/).first().waitFor();
    const submission={id:'meeting-old',app:'meeting-python',mode:'applet',task:'meeting',target:'python',shell:'tools',
      provider:'local',model:'fixture',status:'finished',prompt:'Calculate the cost of a meeting.',score:9,
      files:{'app.py':'def main(d): return round(d[0]*d[1]*d[2]/60)'},events:[{kind:'answer',at:1,text:'Implemented the meeting calculation.'}]};
    await p.route('**/benchmark',r=>r.fulfill({json:submission}));
    await p.evaluate(()=>location.hash='#/viewer/bench/meeting-old?continue=1');
    await p.getByLabel('New project name').fill('Tax');
    await click('Continue from files');
    await p.waitForURL(/workspace\/Tax\/1/);
    assert.deepEqual(library.read('Tax').files,submission.files);
    await p.locator('#task').fill('Add sales tax at ten percent.');
    await click('Send task');
    await p.getByText(/All finished 7/).first().waitFor();
    assert.ok(requests[5].some(m=>m.role==='user'&&m.content===submission.prompt));
    assert.match(library.read('Tax').files['app.py'],/1.1/);
    assert.deepEqual(library.read('Tax').candidates[0].record.artifact.files,submission.files);
    await click('Files and preview');
    await click('Run artifact');
    await p.locator('.artifactOutput').getByText('26400',{exact:true}).waitFor({timeout:45000});
    if(mode==='sandbox'){
      await newProject('Python function','Linux');
      await p.locator('.execution').filter({hasText:'Docker'}).waitFor();
      await click('Run checks');
      await p.getByText(/Expected .*got/).first().waitFor({timeout:45000});
      await p.locator('.projectPicker select').selectOption('Website');
      await p.locator('.execution').filter({hasText:'In browser'}).waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('Catalog, browser-only session and checks, v2 continuation, restart, history and file editing passed.');
  }catch(e){console.error(errors,(await p.locator('body').innerText()).slice(-980));throw e}
  finally{server?.close();await b.close();fs.rmSync(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
