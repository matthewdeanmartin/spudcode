'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
async function test(){
  const app=await require('../scripts/demos/server.cjs').start({id:'modular'});
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const page=await browser.newPage({viewport:{width:390,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  const click=text=>page.getByRole('button',{name:text,exact:true}).click();
  try{
    await page.goto(app.url);
    await page.getByRole('navigation',{name:'Main'}).waitFor();
    await page.getByText('Office tools',{exact:true}).first().click();
    const office=page.frameLocator('iframe[title="Website preview"]');
    await office.locator('#task').selectOption({index:1});
    await office.locator('#sample').click();
    await office.locator('#preview').getByText(/Matched · 2 rows/).waitFor();
    await page.evaluate(async()=>{
      await api('switch',{name:'Acceptance',id:'applet-modular',workflow:'guided'});
      await refreshContext();go('projects/Acceptance?tab=execution');
    });
    await page.getByLabel('Guided workflow method').selectOption('acceptance');
    await page.getByLabel('Model consultations').selectOption('ask');
    await page.getByLabel(/Interaction check/).fill('["add","!result=1"]');
    await click('Save settings');
    await page.getByText('Project settings saved.').waitFor();
    await click('Open workspace');
    await page.locator('#task').fill('Make the example pass');
    await click('Send task');
    await page.getByText(/Starter already passed/).first().waitFor();
    await page.evaluate(()=>go('projects/Acceptance?tab=git'));
    await page.getByLabel('app.js',{exact:true}).check();
    await click('Review snapshot');
    await page.getByText(/Added app.js/).first().waitFor();
    await page.getByLabel('Commit message').fill('Example code');
    await click('Commit locally');
    await page.getByText(/Committed locally/).first().waitFor();
    const A=require('../ui/applets');
    const spec={prompt:A.tasks.meeting.prompt,examples:A.tasks.meeting.examples};
    const files=A.create('custom','web',undefined,spec).project.snapshot();
    files['app.js']='function main([p,m,r]){return p<1||m<0||r<0?-1:Math.round(p*m*r/60)}';
    const pack=await page.evaluate(({files,spec})=>api('artifact',{action:'publish',files,target:'web',task:'custom',spec}),{files,spec});
    const zip=require('fflate').unzipSync(Buffer.from(pack.zip,'base64'));
    const http=require('node:http').createServer((req,res)=>{
      if(req.url!=='/tools/meeting/')return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':'text/html'});res.end(zip['index.html']);
    });
    await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
    try{
      const offline=await browser.newPage();
      const url='http://127.0.0.1:'+http.address().port+'/tools/meeting/';
      await offline.route('**/*',r=>r.request().url()===url?r.continue():r.abort());
      await offline.goto(url);
      await offline.reload();
      await offline.getByText('Run app').click();
      await offline.getByText('24000',{exact:true}).waitFor({timeout:7000});
      await offline.close();
    }finally{http.close()}
    assert.deepEqual(errors,[]);
    console.log('Installed Office, workflow selection, passing-starter short circuit and isolated commit passed');
  }catch(e){console.error(errors,(await page.locator('body').innerText()).slice(-700));throw e}
  finally{await browser.close();app.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
