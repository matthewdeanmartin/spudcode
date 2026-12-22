'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const {unzipSync}=require('fflate');
const {open}=require('../bench/applet-browser');
const {gradeData,upload}=require('../bench/office/web/data-grade');
const {trial,suites}=require('../bench/office/web/run');
const reference=require('./data-fixtures.cjs');
const files=require('../ui/applets').create('data','site').project.snapshot();
async function portable(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'spud-sheet-'));
  const client=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome',chromiumSandbox:true});
  const service=require('../src/spud/artifacts').serviceFor(()=>null);
  try{
    const save=action=>service.handle({action,files,target:'site',task:'data'},{});
    const {html}=await save('html'),{zip}=await save('zip');
    const tree=unzipSync(Buffer.from(zip,'base64'));
    assert.equal(Object.keys(tree).length,4);
    assert.ok(tree['vendor/spud-data.js']);
    assert.equal((await save('dependencies')).files['vendor/spud-data.js'],Buffer.from(tree['vendor/spud-data.js']).toString());
    fs.mkdirSync(path.join(tmp,'vendor'));
    for(const [file,body] of Object.entries(tree))fs.writeFileSync(path.join(tmp,file),body);
    fs.writeFileSync(path.join(tmp,'single.html'),html);
    const page=await client.newPage({offline:true,viewport:{width:375,height:700}});
    const requests=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    page.setDefaultTimeout(10000);
    for(const file of ['index.html','single.html']){
      await page.goto(pathToFileURL(path.join(tmp,file)).href);
      const field=page.locator('#file');
      await field.setInputFiles(upload([['Item','Amount'],['<b>Kit</b>','=A2+1']],false));
      await page.locator('#result td').first().waitFor();
      assert.equal(await page.locator('#result b').count(),0);
      const [csv]=await Promise.all([page.waitForEvent('download'),page.locator('#csv').click()]);
      assert.match(fs.readFileSync(await csv.path(),'utf8'),/'=A2\+1/);
      await field.setInputFiles(upload([['Name','Qty'],['Topaz',7]],true));
      await page.getByText('Topaz',{exact:true}).first().waitFor();
      const [excel]=await Promise.all([page.waitForEvent('download'),page.locator('#excel').click()]);
      const X=require('@e965/xlsx'),wb=X.read(fs.readFileSync(await excel.path()));
      assert.equal(wb.Sheets.Results.A2.v,'Topaz');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.evaluate(async()=>{
        const SQL=await window.SpudData.sqlite(),db=new SQL.Database();
        try{return db.exec('SELECT 42')[0].values[0][0]}finally{db.close()}
      }),42);
      await field.setInputFiles(upload([['Bad','Bad'],['x','y']],false));
      await page.getByText(/unique, nonempty/).waitFor();
      assert.ok(await page.locator('#csv').isDisabled());
      assert.equal(await page.locator('#result tr').count(),0);
      assert.ok(!(await save('html')).html.includes('Topaz'));
    }
    // Controls created at startup must remain wired through refreshes and imports.
    await page.reload();
    await page.evaluate(()=>{
      const el=document.createElement('input'),c=document.createElement('canvas');
      el.id='filter';c.id='plot';
      document.querySelector('#controls').append(el);
      document.querySelector('#charts').append(c);
      window.counts=[0,0];
      const refresh=window.SpudData.start(rows=>{
        window.counts[1]++;
        return rows.filter(r=>r.Name.includes(el.value));
      },async rows=>{
        window.counts[0]++;
        el.value='';
        rows[0].Name='mutated';
      });
      el.onchange=refresh;
    });
    const uploadRows=async name=>{
      await page.locator('#file').setInputFiles(upload([['Name'],[name],['Bee']],false));
      await page.locator('#result').getByText(name,{exact:true}).waitFor();
    };
    await uploadRows('Apple');
    await page.locator('#filter').fill('Bee');
    await page.locator('#filter').blur();
    await page.getByText('2 input rows · 1 output rows').waitFor();
    assert.equal(await page.locator('#filter').inputValue(),'Bee');
    await uploadRows('Peach');
    assert.deepEqual(await page.evaluate(()=>window.counts),[2,3]);
    assert.equal(await page.locator('#plot').count(),1);
    assert.deepEqual(requests,[]);
    const parent=await require('../src/spud/applet-assets').listen((req,res)=>res.end('<!doctype html><body></body>'));
    const preview=require('../src/spud/artifacts').serviceFor(()=>parent.origin);
    try{
      const live=await client.newPage();
      live.setDefaultTimeout(10000);
      await live.goto(parent.origin);
      const {url}=await preview.handle({action:'preview',files,target:'site',task:'data'},{});
      await live.evaluate(src=>{
        const frame=document.createElement('iframe');
        frame.setAttribute('sandbox','allow-scripts allow-downloads');
        frame.src=src;
        document.body.append(frame);
      },url);
      const frame=live.frameLocator('iframe');
      await frame.locator('#file').setInputFiles(upload([['Name','Qty'],['Kiwi',12]],false));
      const [saved]=await Promise.all([live.waitForEvent('download'),frame.locator('#csv').click()]);
      assert.match(fs.readFileSync(await saved.path(),'utf8'),/Kiwi,12/);
    }finally{preview.close();parent.close()}
    console.log('Offline HTML, extracted ZIP, CSV and Excel downloads, size, escaping and SQLite passed');
  }finally{service.close();await client.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
async function grading(){
  const b=await open();
  try{
    // Two at a time keeps this quick without starving a small computer.
    const queue=[...suites.data];
    const next=async()=>{for(let t;(t=queue.shift());){
      const good=reference(t);
      const checks=await gradeData(b,t,good,null);
      assert.equal(checks.length,9);
      assert.deepEqual(checks.filter(c=>!c.passed),[],t.id+' '+JSON.stringify(checks.filter(c=>!c.passed)));
      const wrong={...good,'app.js':good['app.js'].replace('D.start(rows=>{','D.start(rows=>{ rows = rows.slice(0,1);')};
      const bad=await gradeData(b,t,wrong,null,true);
      assert.equal(bad.find(c=>c.name==='Example report').passed,false,t.id);
      console.log(t.id,'9/9, wrong report rejected');
    }};
    await Promise.all([next(),next()]);
    const t=suites.data[0],code=reference(t)['app.js'];
    for(const [broken,check,reason] of [
      [code.replace("field('refunds').checked","(field('refunds').checked=false)"),
        'Interactive update',/#refunds changed to true but reset to false/],
      [code.replace('const refresh=D.start(rows=>{',
        "get('controls').innerHTML='<input id=refunds>'; const refresh=D.start(rows=>{get('controls').replaceChildren(); throw Error('lost');"),
        'Controls and columns',/#refunds existed before the upload but disappeared/]
    ]){
      const result=await gradeData(b,t,{...files,'app.js':broken},null,true);
      assert.match(result.find(c=>c.name===check).error,reason);
    }
    for(const [body,expected] of [
      ['return undefined;',/Got undefined/],
      ['return [[1]];',/Output row 1 is an array/]
    ]){
      const bad={...files,'app.js':'window.SpudData.start(rows=>{'+body+'});'};
      const checks=await gradeData(b,t,bad,null,true);
      assert.match(checks.find(c=>c.name==='Example report').error,expected);
    }
    let turn=0;
    const inspector={id:'inspector',connect:async()=>'fixture',async chat(messages,tools){
      const request=(name,args)=>({finish:'tool_calls',message:{tool_calls:[{id:'p'+turn,type:'function',function:{name,arguments:JSON.stringify(args)}}]}});
      if(++turn===1)return request('run_tests',{});
      if(turn===2){
        assert.match(tools.find(t=>t.function.name==='interact').function.description,/sample CSV/);
        return request('interact',{actions:['?preview']});
      }
      assert.match(messages.at(-1).content,/R1/);
      return request('write_file',{path:'app.js',content:code});
    }};
    assert.equal((await trial(t,inspector,b)).score,9);
    for(const editingMode of ['tools','whole-files']){
      const model={id:'scripted',connect:async()=>'fixture',async chat(messages){
        assert.ok(!JSON.stringify(messages).includes('2024-02-29'));
        return {message:editingMode==='tools'?{tool_calls:[{id:'w',type:'function',function:{name:'write_file',arguments:JSON.stringify({path:'app.js',content:code})}}]}:
          {content:'app.js\n'+String.fromCharCode(96).repeat(3)+'js\n'+code+'\n'+String.fromCharCode(96).repeat(3)},finish:'stop'};
      }};
      const result=await trial(t,model,b,{editingMode});
      assert.equal(result.score,9);
      assert.equal(result.stopReason,'verified');
      assert.equal(result.task,'data');
      assert.equal(result.events.filter(e=>e.kind==='input').length,1);
      console.log(editingMode,'trial passed');
    }
  }finally{await b.close()}
}
Promise.all([portable(),grading()]).catch(e=>{console.error(e);process.exitCode=1});

