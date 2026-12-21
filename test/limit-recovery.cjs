'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {Library}=require('../src/spud/library'),{listen}=require('../src/spud/web'),{toolbox}=require('../src/spud/tools');
async function main(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-limits-')),library=new Library(root);
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  let server;
  const requests=[];
  try{
    const page=await browser.newPage();page.setDefaultTimeout(15000);
    const model={id:'fixture',models:async()=>['fixture'],chat:async(messages,tools,signal,preset)=>{
      requests.push({messages,preset});
      return {message:{role:'assistant',tool_calls:[{type:'function',id:'turn'+requests.length,function:{
        name:'write_file',arguments:JSON.stringify({path:'app.js',content:'function main(x){return x===2?4:0}'})}}]},usage:{completion_tokens:64}};
    }};
    server=await listen({model,library,mode:'workspace',browserStart:true,tools:await toolbox({mode:'workspace'}),tuningFile:path.join(root,'prefs','p.json')});
    await page.goto(server.url);
    await page.getByRole('navigation',{name:'Main'}).waitFor();
    await page.evaluate(async()=>{
      await api('switch',{name:'Limits',id:'applet-web',workflow:'agent',spec:{prompt:'Double the input.',examples:[[2,4],[3,6]]}});
      const p=await api('project',{name:'Limits'});
      await api('project-settings',{name:p.name,token:p.token,options:{browser:{turns:1}}});
      await refreshContext();go('workspace');
    });
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    await page.locator('#task').fill('Double every integer.');
    await click('Send task');
    await page.getByText('Hit the turn limit').waitFor();
    assert.equal(requests.length,1);
    await page.reload();
    await page.locator('.limitRecovery').getByText(/1\/2 public checks/).waitFor();
    await page.getByLabel('Extra output tokens (optional)').fill('64');
    await click('Continue');
    await page.getByText('Hit the output token limit').waitFor();
    assert.equal(requests.length,2);
    assert.equal(requests[1].preset.max_tokens,64);
    assert.ok(requests[1].messages.some(m=>m.content.includes('1/2 public checks')));
    await click('Keep current work');
    await page.locator('.limitRecovery').waitFor({state:'hidden'});
    assert.equal(requests.length,2);
    assert.match(library.read('Limits').files['app.js'],/return/);
    console.log('Partial score, reload, explicit output allowance and decline passed');
  }finally{server?.close();await browser.close();fs.rmSync(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
