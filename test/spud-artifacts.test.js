'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Library}=require('../src/spud/library');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {serviceFor,validate,zip}=require('../src/spud/artifacts');
const {site}=require('../src/spud/artifact-site');
const {describe,benchmark}=require('../ui/artifact');
const {summary,personal}=require('../src/spud/metrics');
const {unzipSync}=require('fflate');
const model={id:'fixture',chat:async()=>({message:{content:'Done'}})};
function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-final-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return new Library(root);
}
test('each conversation retains only its latest task snapshot across edits and reopening',async t=>{
  const library=fixture(t);
  const tools=await toolbox({mode:'workspace',template:'browser'});
  const s=new Session({tools,model});
  library.attach(s,'Example');
  assert.deepEqual(library.recent(),[]);
  const page=text=>tools.project.write('index.html',text);
  page('one');await s.run('Read it');
  page('two');await s.run('Read again');
  s.changeThread({op:'new',title:'Second'});
  page('three');await s.run('Describe it');
  page('later edit');s.persist();
  const saved=library.read('Example');
  assert.equal(saved.files['index.html'],'later edit');
  assert.equal(library.recent().length,2);
  const restored=new Session({tools:await toolbox({mode:'workspace',template:'browser'}),model});
  library.attach(restored,'Example',saved);
  assert.equal(restored.threads.get(1).artifact.files['index.html'],'two');
  assert.equal(restored.threads.get(1).artifact.template,'browser');
  assert.equal(restored.threads.get(2).artifact.files['index.html'],'three');
  assert.equal(restored.threads.get(2).artifact.model,'fixture');
});
test('source ZIP includes only validated files and preserves paths and Unicode',()=>{
  const files={'index.html':'🥔','src/app.mjs':'export {}'};
  const data=unzipSync(Buffer.from(zip(validate({files,events:[{text:'private'}]}).files),'base64'));
  assert.deepEqual(Object.keys(data),Object.keys(files));
  assert.equal(Buffer.from(data['index.html']).toString(),'🥔');
  for(const name of ['../escape.js','/bad.py','test/../../bad.py','a\\b.js','C:/a.py','nul.py'])
    assert.throws(()=>validate({files:{[name]:'x'}}));
});
test('archive evidence is independent of grade and never treats investigation fixtures as output',()=>{
  const row={status:'finished',model:'test',score:0,app:'dating',details:{source:'print(1)'},events:[{kind:'stop'}]};
  assert.equal(describe(benchmark(row)).entry,'game.py');
  assert.equal(personal([summary(row)])[0].hasArtifact,true);
  assert.equal(benchmark({...row,status:'recorded'}),undefined);
  assert.equal(benchmark({...row,mode:'hunt',files:{'main.py':'x'}}),undefined);
  assert.equal(benchmark({...row,mode:'shell'}),undefined);
  assert.equal(describe({files:{'README.md':'hello'}}).kind,'source');
  for(const {id} of require('../src/spud/catalog').catalog)
    assert.equal(validate({files:require('../src/spud/catalog').filesFor(id),template:id}).info.id,id);
});
test('standalone sites resolve modules only against the submitted file tree',async()=>{
  const files={'index.html':'<link rel="stylesheet" href="style.css"><script type="module" src="./src/main.mjs"></script>',
    'style.css':'body{color:red}','src/main.mjs':'import {value} from "./app.mjs"; console.log(value)','src/app.mjs':'export const value="hello";'};
  const html=await site(files);
  assert.match(html,/<style>body\{color:red\}/);
  assert.match(html,/hello/);
  assert.doesNotMatch(html,/previewError|src="/);
  const classic=await site({'index.html':'<script defer src="main.js"></script><main>Hello</main>','main.js':'document.querySelector("main").remove()'});
  assert.ok(classic.indexOf('<main>')<classic.indexOf('document.querySelector'));
  await assert.rejects(site({...files,'src/main.mjs':'import "node:fs"'}),/relative imports/);
  await assert.rejects(site({...files,'src/main.mjs':'import "../package.json"'}),/Missing local resource/);
  await assert.rejects(site({'index.html':'<script src="https://example.org/main.js"></script>'}),/Missing local/);
});
test('preview URLs are single use, sandboxed and limited to the embedding app',async t=>{
  const app=serviceFor(()=>'http://localhost:8310');
  t.after(()=>app.close());
  const {url}=await app.handle({action:'preview',files:{'index.html':'<p>Hello</p>'}},{});
  const res=await fetch(url);
  const csp=res.headers.get('content-security-policy');
  assert.match(csp,/sandbox allow-scripts;/);
  assert.match(csp,/default-src 'none'/);
  assert.match(csp,/frame-ancestors http:\/\/localhost:8310/);
  assert.doesNotMatch(csp,/allow-same-origin|allow-popups/);
  assert.match(await res.text(),/previewError/);
  assert.equal((await fetch(url)).status,404);
});
test('fork creates only browser projects and archived programs remain source only',async t=>{
  const library=fixture(t),app=serviceFor(()=>null),ctx={library,mode:'workspace',model};
  t.after(()=>app.close());
  const input={action:'fork',name:'Example',files:{'index.html':'<p>Hello</p>','app.js':'','style.css':''}};
  await assert.rejects(app.handle({...input,files:{'main.py':'print(42)'}},ctx),/archived layout/);
  assert.equal((await app.handle(input,ctx)).project,input.name);
  assert.equal(library.read('Example').environment,'browser');
  assert.deepEqual(library.read('Example').files,input.files);
  await assert.rejects(app.handle(input,ctx),/exists/);
  await assert.rejects(app.handle({...input,action:'run'},ctx),/Host execution retired/);
});
