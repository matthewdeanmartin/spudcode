'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const fixtures=require('../scripts/demos/server.cjs');
async function test(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const server=await fixtures.start({id:'modular'});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  try{
    await page.goto(server.url);
    await page.getByRole('navigation',{name:'Main'}).waitFor();
    await page.evaluate(async()=>{
      await api('switch',{name:'Modules',id:'applet-modular',workflow:'agent-scripts'});
      await refreshContext();
      go('projects/Modules?tab=execution');
    });
    await page.getByLabel('Model turns').fill('6');
    await page.getByLabel('Minutes',{exact:true}).fill('3');
    await page.getByLabel(/Interaction check/).fill('["add","!result=2"]');
    await page.getByRole('button',{name:'Save settings'}).click();
    await page.getByText('Project settings saved.').waitFor();
    await page.evaluate(()=>go('projects/Modules?tab=instructions'));
    await page.getByLabel('Import SKILL.md or ZIP').setInputFiles({name:'SKILL.md',mimeType:'text/markdown',
      buffer:Buffer.from('---\nname: totals\ndescription: Check totals\n---\nCompare sums.')});
    await page.getByText('Use this skill',{exact:true}).click();
    await page.getByText('Save settings',{exact:true}).click();
    await page.getByText('Project settings saved.').waitFor();
    await page.getByText(/Saved project package · totals/).waitFor();
    await page.evaluate(()=>go('projects/Modules/files/app.js'));
    await page.getByRole('button',{name:'Edit file'}).click();
    await page.getByLabel('Symbol',{exact:true}).fill('result');
    await page.getByRole('button',{name:'Find references'}).click();
    await page.getByText(/Declaration and uses.*2:7/).waitFor({timeout:5000});
    await page.getByLabel('New name',{exact:true}).fill('counterOutput');
    await page.getByRole('button',{name:'Rename in draft'}).click();
    assert.match(await page.getByLabel('Source',{exact:true}).inputValue(),/const counterOutput=document.querySelector\('#result'\)/);
    await page.getByRole('button',{name:'Cancel edit'}).click();
    const result=await page.evaluate(async()=>{
      const name='Modules';

      const get=()=>api('project',{name});
      const {options}=await get();
      if(options.browser.turns!==6||options.browser.minutes!==3)throw Error('Settings did not save');

      const run=async task=>{
        const trace=[];
        await browserTurn(await api('state'),task,new AbortController(),e=>trace.push(e));
        return trace.filter(e=>['error','check','tool','stop','change'].includes(e.kind));
      };
      const failed=await run(null);
      const events=await run('Increment by two.');
      const {files}=await get();
      const {undo}=await api('state');
      const artifact={files,target:'site',task:'modular'};
      const {html}=await api('artifact',{...artifact,action:'html'});
      await api('artifact',{...artifact,action:'fork',name:'Copy'});
      await api('switch',{name:'Copy',open:true});
      await api('switch',{name,open:true});
      const restored=await get();
      await api('restore',{id:undo});
      const original=await get();
      const runner=await appletRunner((await api('artifact',{action:'runtime'})).origin);
      const app=Applets.create('modular','site');
      app.project.write('monthly.csv','team,amount\nA,21\nB,40');
      const tools=Applets.toolbox(app,job=>runner.execute(job),false,false,{agentScripts:'js',stateful:true});
      const probe=(name,args)=>tools.execute(name,{handle:'sales',...args},undefined,'agent-scripts');
      await probe('scratch',{action:'open'});
      await probe('run_js',{source:"state.rows=project.csv('monthly.csv')"});
      await probe('run_js',{source:'state.total=state.rows.reduce((s,r)=>s+Number(r.amount),0)'});
      const preview=await probe('run_js',{source:'return state.total'});
      if(JSON.parse(preview.text).value!==61)throw Error('Wrong scratch total');
      await probe('save_scratch',{field:'total',path:'summary.json'});
      if(app.project.read('summary.json')!=='61')throw Error('Missing summary');
      const cancelled=new AbortController();
      setTimeout(()=>cancelled.abort(),100);
      const stop=await runner.execute({files,transform:'while(true){}'},cancelled.signal).catch(e=>e.message);
      const timeout=await runner.execute({files,transform:'while(true){}'}).catch(e=>e.message);
      runner.close();
      return {failed,events,files,html,restored:restored.files,original:original.files,stop,timeout};
    });
    assert.equal(result.failed.at(-1).reason,'failed_check',JSON.stringify(result.failed));
    const tools=result.events.filter(e=>e.kind==='tool');
    assert.deepEqual(tools.map(e=>e.ok),[true,false,true,true],JSON.stringify(result.events).slice(0,1400));
    assert.ok(result.events.some(e=>e.kind==='check'&&e.ok&&e.final));
    assert.ok(result.events.some(e=>e.kind==='change'&&e.files.length===2));
    assert.equal(result.files['plan.txt'],'use 2');
    assert.equal(result.files['src/lib/fail.js'],undefined);
    assert.equal(result.files['src/lib/step.js'],'export const step=2;');
    assert.deepEqual(result.files,result.restored);
    assert.equal(result.original['plan.txt'],undefined);
    assert.equal(result.original['src/lib/step.js'],undefined);
    assert.match(result.stop,/Cancelled/);
    assert.match(result.timeout,/timed out/);
    const layout=await page.evaluate(files=>checkWebsite({...files,
      'index.html':'<button id="add" style="width:500px" tabindex="-1">Add</button><output id="result"></output><script src="app.js"></script>',
      'app.js':'console.error("broken")'},new AbortController().signal,
      ['?phone','?tree','?layout','?style:add','?console'],{task:'modular'}),result.files);
    for(const item of ['Width 375','button#add','skipped by Tab','clipped','500px','broken'])assert.ok(layout.text.includes(item),layout.text);
    const replay=await page.evaluate(async files=>{
      const run=expected=>checkWebsite({...files,
        'index.html':'<input id="upload" type="file"><output id="result"></output><script src="app.js"></script>',
        'app.js':'upload.onchange=async()=>result.textContent=await upload.files[0].text()'},new AbortController().signal,
        ['@upload=public','!result='+expected],{task:'modular'});
      return [await run('public'),await run('other')];
    },result.files);
    assert.ok(replay[0].ok,replay[0].text);
    assert.match(replay[1].text,/Step 2 .*expected other but got public/);
    const exported=await browser.newPage();
    await exported.setContent(result.html);
    await exported.locator('#add').click();
    assert.equal(await exported.locator('#result').innerText(),'2');
    assert.deepEqual(errors,[]);
    console.log('Modular browser worker, checks, export, fork, reopen, undo, cancel and timeout passed.');
  }finally{await browser.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
