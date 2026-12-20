'use strict';
// Explicit integration check. Uses an installed browser and a scripted provider.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {chooser}=require('../src/spud/applet-web');
const {open}=require('../bench/applet-browser');
const {grade}=require('../bench/applet-grader');
const formFiles={
  'index.html':'<form>'+['people','minutes','rate'].map(n=>'<label>'+n+'<input name="'+n+'" type="number"></label>').join('')+'<button>Calculate</button></form><output></output>',
  'style.css':'form { display:grid; }'
};
const fixtures={
  web:'function main([p,m,r]){return p<1||m<0||r<0?-1:Math.round(p*m*r/60)}',
  wasm:'(module (func (export "main") (param i32 i32 i32) (result i32) local.get 0 i32.const 1 i32.lt_s local.get 1 i32.const 0 i32.lt_s i32.or local.get 2 i32.const 0 i32.lt_s i32.or if (result i32) i32.const -1 else local.get 0 local.get 1 i32.mul local.get 2 i32.mul i32.const 30 i32.add i32.const 60 i32.div_s end))',
  python:'def main(data):\n    p,m,r=data\n    return -1 if p<1 or min(m,r)<0 else (p*m*r+30)//60'
};
async function engines(){
  const b=await open();
  try{
    for(const [target,source] of Object.entries(fixtures)){
      const page=await b.create(target);
      try{
        const results=await grade('meeting',inputs=>page.execute({source,inputs}));
        assert.equal(results.filter(r=>r.passed).length,9,target);
        console.log(target,'9/9',page.metrics);
        if(target==='wasm'){
          for(const [bad,why] of [
            ['(module (func (export "other")))','must export'],
            ['(module (func (export "main") (result i32) i32.const 0))','param i32'],
            ['(module (import "env" "f" (func)))','Remove imports'],
            ['(module (func (export "main") (param i32 i32 i32) (result i32) unreachable))','trapped']
          ])await assert.rejects(page.execute({source:bad,inputs:[[1,2,3]]}),new RegExp(why));
        }
        if(target==='python'){
          for(const [bad,why] of [['def main(): return 1','one positional'],['def main(x): return set()','JSON compatible'],['def main(x): return missing','app.py:1 NameError']])
            await assert.rejects(page.execute({source:bad,inputs:[1]}),new RegExp(why));
        }
        if(target!=='web')continue;
        const files={'app.js':source};
        const shell=command=>page.execute({files,command});
        assert.equal((await shell('mkdir /tmp/a && cd /tmp/a && echo Hi > note')).exit,0);
        assert.match((await shell('cat note')).text,/Hi/);
        assert.equal((await shell('rm note')).exit,0);
        assert.equal((await shell('cat note')).exit,1);
        assert.equal(files['app.js'],source);
        assert.equal((await shell('cd /tmp/project && cat app.js')).exit,0);
      }finally{await page.close()}
    }
    const probes=await b.create('web');
    try{
      const files={'app.js':'function main(x){return 2*x}', 'app.py':'def main(x): return x*x'};
      for(const [command,value] of [
        ["node -e 'console.log(require(\"./app.js\").main(3))'",'6'],
        ["python3 -c 'import app;print(app.main(4))'",'16'],
        ["python - <<'EOF'\nprint(6*7)\nEOF",'42'],
        ["echo hi | python3 -c 'print(input())'",'hi']
      ]){
        const r=await probes.execute({files,command,snippets:true});
        assert.equal(r.exit,0,r.text);
        assert.equal(r.text.trim().split('\n').at(-1),value);
      }
    }finally{await probes.close()}
    const form=await b.create('page');
    const inspect=(width,files)=>form.execute({inspect:true,width,vision:true,inputs:[[6,30,8000]],files,source:fixtures.web});
    for(const width of [375,900]){
      const view=await inspect(width,formFiles);
      assert.equal(view.width,width);
      assert.deepEqual(view.values,[24000]);
      assert.ok(view.tree.some(line=>line.includes('people')));
      assert.ok(view.image.startsWith('data:image/jpeg;base64,')&&view.image.length>2000);
    }
    const broken=await inspect(375,{'index.html':'<form><button>Submit</button></form>','style.css':'form{width:700px}'});
    assert.ok(broken.findings.some(s=>s.includes('overflow')));
    assert.ok(broken.findings.some(s=>s.includes('name=rate')));
    const run=inputs=>form.execute({inputs,files:formFiles,source:fixtures.web});
    assert.equal((await grade('meeting',run)).filter(c=>c.passed).length,9);
    await assert.rejects(form.execute({inputs:[[1,1,1]],source:fixtures.web,files:{...formFiles,'index.html':'no form'}}),/submit button/);
    await form.close();
  }finally{await b.close()}
}
async function visualSession(){
  // Exercise the real agent loop, browser screenshot and independent grade together.
  const files={...formFiles,'app.js':fixtures.web};
  const calls=Object.entries(files).map(([path,content])=>['write_file',{path,content}]);
  calls.push(['inspect_ui',{}]);
  let seen=0;
  const model={id:'scripted',connect:async()=>'scripted',chat:async messages=>{
    const call=calls.shift();
    if(!call){
      seen=messages.at(-1).content.filter(p=>p.type==='image_url'&&p.image_url.url.startsWith('data:image/jpeg')).length;
      return {message:{role:'assistant',content:'Finished'}};
    }
    return {message:{role:'assistant',tool_calls:[{id:'c'+calls.length,type:'function',function:{name:call[0],arguments:JSON.stringify(call[1])}}]}};
  }};
  const row=await require('../bench/applets').single({task:'meeting',target:'page'},model,()=>{},{shell:'vision',budgetMs:45000});
  assert.equal(seen,2);
  assert.equal(row.stopReason,'answered');
  assert.equal(row.score,9);
  assert.ok(row.events.some(e=>e.kind==='tool'&&e.name==='inspect_ui'&&e.ok));
  assert.ok(!JSON.stringify(row).includes('data:image/jpeg'));
  console.log('Vision session, layout inspection and independent form grade passed');
}
async function studio(){
  let calls=0;
  const model={id:'scripted',endpoint:'test',models:async()=>['scripted'],chat:async(messages,tools)=>{
    assert.ok(tools.some(t=>t.function.name==='bash'));
    const [name,args]=[['write_file',{path:'app.js',content:fixtures.web}],['run_tests',{}]][calls++]||[];
    return {message:name?{role:'assistant',content:'',tool_calls:[{id:'c'+calls,type:'function',function:{name,arguments:JSON.stringify(args)}}]}:{role:'assistant',content:'Done'}};
  }};
  const b=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome',chromiumSandbox:true});
  const server=await chooser({model});
  try{
    const page=await b.newPage();
    page.setDefaultTimeout(30000);
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e)});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))});
    await page.goto(server.url);
    await page.getByText('Temporary browser studio',{exact:true}).click();
    await page.getByText('Create project',{exact:true}).click();
    await page.check('#shell');
    await page.click('#send');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Task ended'));
    assert.match(await page.innerText('#status'),/answered/);
    assert.match(await page.innerText('#checks'),/passed/);
    assert.equal(calls,3);
    await page.click('#run');
    await page.waitForFunction(()=>document.querySelector('#output').textContent==='$240.00');
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download')]);
    await page.click('#undo');
    assert.match(await page.inputValue('#source'),/return null/);
    const replace=()=>page.getByRole('button',{name:'Replace draft'}).click();
    await page.setInputFiles('#open',await download.path());
    await replace();
    await page.waitForFunction(()=>document.querySelector('#source').value.includes('Math.round'));
    assert.equal(await page.innerText('#checks'),'Unchecked');
    await page.fill('#source','function main(){while(true){}}');
    await page.click('#run');
    await page.waitForTimeout(300);
    await page.click('#stop');
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Stopped');
    await page.click('#new');
    await replace();
    await page.selectOption('#task','custom');
    await page.click('#create button.primary');
    await page.fill('#source','function main([a,b,c]){return a+b+c}');
    await page.click('#check');
    await page.waitForFunction(()=>document.querySelector('#checks').textContent.includes('passed'));
    const form={format:'spud-applet-v1',target:'page',task:'meeting',files:{...formFiles,'app.js':fixtures.web}};
    await page.setInputFiles('#open',{name:'form.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(form))});
    await replace();
    await page.waitForFunction(()=>document.querySelector('#run').textContent.includes('interactive'));
    await page.click('#run');
    const frame=page.frameLocator('#formPreview iframe');
    for(const [name,value] of Object.entries({people:'6',minutes:'30',rate:'8000'}))await frame.locator('[name='+name+']').fill(value);
    await frame.getByRole('button').click();
    await frame.getByText('24000',{exact:true}).waitFor();
    await page.setViewportSize({width:375,height:740});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=document.documentElement.clientWidth));
    assert.deepEqual(errors,[]);
    console.log('Browser Session, export, undo, import, cancellation and narrow layout passed');
  }finally{await b.close();server.close()}
}
engines().then(visualSession).then(studio).catch(e=>{console.error(e);process.exitCode=1});
