'use strict';
// Run with node test/artifact-browser.cjs. No model calls or user projects.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
const {Library}=require('../src/spud/library');
const Applets=require('../ui/applets');
async function main(){
  const library=new Library(fs.mkdtempSync(path.join(os.tmpdir(),'spud-artifact-')));
  const model={id:'fixture',models:async()=>['fixture']};
  const tools=await toolbox({mode:'workspace',template:'browser'});
  tools.project.write('index.html','<button>Try me</button><script type="module" src="src/main.mjs"></script>');
  tools.project.write('src/app.mjs','export const value=42;');
  tools.project.write('src/main.mjs','import {value} from "./app.mjs"; document.querySelector("button").onclick=e=>e.target.textContent=value;');
  const server=await listen({mode:'workspace',tools,library,model,name:'Example'});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  const p=await browser.newPage(),errors=[];
  p.setDefaultTimeout(12000);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const route=hash=>p.evaluate(h=>location.hash=h,hash);
  const open=async artifact=>{
    await route('#/viewer');
    if(await p.getByText('Clear snapshot',{exact:true}).isVisible())await click('Clear snapshot');
    await p.locator('input[type=file]').setInputFiles({name:'files.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({events:[{kind:'task',at:1,text:'Example'}],artifact}))});
    await click('Open artifact');
  };
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto(server.url);
    await p.getByRole('navigation',{name:'Main'}).waitFor();
    const diagnostic=await p.evaluate(async()=>{
      const signal=new AbortController().signal;
      const files={'index.html':'<input id="qty"><button id="add">Add</button><output id="result"></output><script defer src="app.js"></script>',
        'app.js':'document.getElementById("add").onclick=()=>document.getElementById("result").textContent=document.getElementById("qty").value;'};
      const lint=await api('lint-js',{source:'document.title=oops'});
      const trial=await checkWebsite(files,signal,['qty=2','add','?result']);
      const fresh=await checkWebsite(files,signal,['?result']);
      return {lint,trial,fresh};
    });
    assert.match(diagnostic.lint.text,/no-undef/);
    assert.equal(diagnostic.trial.ok,true);
    assert.match(diagnostic.trial.text,/#result .*"2"/);
    assert.doesNotMatch(diagnostic.fresh.text,/"2"/);
    await route('#/viewer');
    await p.getByText('Recent sessions').waitFor();
    assert.equal(await p.getByText('View current session').count(),0);
    await route('#/projects/Example/files/index.html');
    assert.equal(await p.locator('.previewMount iframe').count(),0);
    await click('Preview website');
    const preview=p.frameLocator('.previewMount iframe');
    await preview.getByText('Try me').click();
    await preview.getByText('42').waitFor();
    assert.equal(await preview.locator('body').evaluate(()=>{try{return !!parent.document}catch{return false}}),false);
    await p.getByLabel('Width').selectOption('375px');
    assert.equal((await p.locator('.previewMount iframe').boundingBox()).width,375);
    await click('Restart preview');
    await preview.getByText('Try me').waitFor();
    await click('Stop');
    assert.equal(await p.locator('.previewMount iframe').count(),0);
    const [zip]=await Promise.all([p.waitForEvent('download'),click('Download source ZIP')]);
    assert.match(zip.suggestedFilename(),/\.zip$/);
    await click('Export options');
    const [html]=await Promise.all([p.waitForEvent('download'),click('Download standalone HTML')]);
    assert.match(fs.readFileSync(await html.path(),'utf8'),/42/);
    await click('Fork as project');
    await p.getByLabel('New project name').fill('Copy');
    await click('Create copy');
    await p.getByRole('heading',{name:'Copy',exact:true}).waitFor();
    assert.deepEqual(library.read('Copy').files,require('../src/spud/legacy-import').conversion(library.read('Example')).files);
    assert.equal(library.read('Copy').environment,'browser');
    const submission={id:'test-meeting',status:'finished',model:'fixture',app:'meeting-page',mode:'applet',target:'page',task:'meeting',
      shell:'tools',score:8,cost:0.01,events:[{kind:'task',at:1,text:'Build a form'}],files:Applets.create('meeting','page').project.snapshot()};
    await p.route('**/benchmark',r=>r.fulfill({json:submission}));
    await route('#/viewer/bench/test-meeting');
    await click('Continue as project');
    await p.getByLabel('Destination').selectOption('Copy');
    await click('Attach candidate');
    await p.getByRole('heading',{name:'Saved candidates'}).waitFor();
    const candidate=library.read('Copy').candidates[0].record;
    assert.deepEqual(candidate.artifact.files,submission.files);
    assert.equal(candidate.benchmark.source,'test-meeting');
    assert.equal(candidate.benchmark.score,8);
    assert.equal(await p.getByRole('link',{name:'Source benchmark'}).getAttribute('href'),'#/viewer/bench/test-meeting');
    await p.unroute('**/benchmark');
    await p.getByRole('link',{name:'Open artifact'}).click();
    await p.getByRole('button',{name:'Preview website'}).waitFor();
    await p.reload();
    await p.getByRole('button',{name:'Preview website'}).waitFor();
    await open({files:{'index.html':'<script>throw Error("broken preview")</script>'}});
    await click('Preview website');
    await p.locator('.artifact [role=alert]').getByText(/broken preview/).waitFor();
    await open({files:{'main.py':'import sys\nprint("Hello",sys.stdin.read(),sys.argv[1])'}});
    await p.getByLabel('Arguments as JSON').fill('["world"]');
    await p.getByLabel('Standard input').fill('brave');
    await click('Run artifact');
    await p.getByText('Hello brave world',{exact:true}).waitFor({timeout:45000});
    for(const target of ['python','page','web']){
      const app=Applets.create('meeting',target);
      const files=app.project.snapshot();
      if(target==='page'){
        files['index.html']='<form>'+['people','minutes','rate'].map(n=>'<label>'+n+'<input type="number" name="'+n+'"></label>').join('')+'<button>Submit</button><output></output></form>';
        files['style.css']='button {color: blue}';
      }
      if(target==='web'||target==='page')files['app.js']='function main(data){return 42}';
      if(target==='python')files['app.py']='def main(data): return 42';
      await open({task:'meeting',target,files});
      if(target==='page'){
        await click('Preview website');
        await preview.getByText('Submit').waitFor();
        assert.deepEqual(await preview.locator('input').evaluateAll(fields=>fields.map(f=>f.valueAsNumber)),app.examples[0][0]);
        await preview.getByText('Submit').click();
        await preview.getByText('42').waitFor();
        await click('Export options');
        const [exported]=await Promise.all([p.waitForEvent('download'),click('Download standalone HTML')]);
        const offline=await browser.newPage();
        offline.setDefaultTimeout(5000);
        const local=path.join(library.root,'example.html');
        await exported.saveAs(local);
        await offline.goto(require('node:url').pathToFileURL(local).href);
        assert.deepEqual(await offline.locator('input').evaluateAll(fields=>fields.map(f=>f.valueAsNumber)),app.examples[0][0]);
        await offline.getByText('Submit').click();
        await offline.getByText('42').waitFor();
        await offline.close();
      }else{
        await click('Run artifact');
        await p.locator('.artifactOutput').getByText('42',{exact:true}).waitFor({timeout:45000});
      }
    }
    const original=library.read('Example');
    await click('Continue as project');
    await p.getByLabel('Destination').selectOption('Example');
    await click('Attach candidate');
    await p.getByRole('heading',{name:'Saved candidates'}).waitFor();
    assert.deepEqual(library.read('Example').files,original.files);
    await p.getByRole('link',{name:'Open artifact'}).click();
    await p.waitForURL(/viewer\/candidate\/Example\/.+view=artifact/);
    await click('Back to recording');
    await p.locator('.sessionViewer article').first().waitFor();
    await click('Continue as project');
    await p.getByLabel('New project name').fill('Meeting finalists');
    await click('Continue from files');
    await p.waitForURL(/workspace\/Meeting%20finalists\/1/);
    assert.equal(library.read('Meeting finalists').environment,'browser');
    assert.ok(library.read('Meeting finalists').files['app.js']);
    await p.getByRole('link',{name:'Open artifact'}).click();
    await click('Open copy in browser studio');
    await p.getByText(/Independent copy/).waitFor();
    assert.deepEqual(errors,['broken preview']);
    console.log('Browser preview, isolation, errors, export, project fork, Python, JS, meeting form and studio draft passed.');
  }catch(e){
    console.error(errors,(await p.locator('body').innerText()).slice(0,900));
    throw e;
  }finally{
    await browser.close();server.close();
    fs.rmSync(library.root,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
