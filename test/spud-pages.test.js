'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
const {build}=require('../scripts/pages.cjs');
test('public artifact excludes private data and supplies working integrity attributes',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pages-check-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const out=build(dir);
  assert.equal(Object.keys(out).length,19);
  for(const [file,bytes] of Object.entries(out)){
    assert.doesNotMatch(file,/\.env|\.lock|node_modules|backend|^web.js/);
    if(/\.(css|js)$/.test(file))assert.ok(out['index.html'].includes(createHash('sha384').update(bytes).digest('base64')));
  }
  assert.deepEqual(out['app.js'],fs.readFileSync(path.join(__dirname,'../ui/app.js')));
  assert.doesNotMatch(out['data.js'],/sk-or-|OPENROUTER_API_KEY|node_modules|Bearer |[A-Z]:\\\\/);
  fs.writeFileSync(path.join(dir,'private.txt'),'Unexpected');
  assert.throws(()=>build(dir),/Unexpected/);
});

test('Eliza uses the bundled session with a project file',async()=>{
  const vm=require('node:vm'),sandbox={AbortController,AbortSignal,TextEncoder,structuredClone,crypto:globalThis.crypto,performance,
    displayDelay:{value:0},setTimeout:callback=>callback()};
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(require('../scripts/browser-session.cjs')(),sandbox);
  vm.runInContext(fs.readFileSync('ui/eliza.js','utf8'),sandbox);
  const model=sandbox.practiceModel('Review','main.js');
  const tools={schemas:[{type:'function',function:{name:'read_file'}}],execute:()=>({ok:true,text:'sample'})};
  const result=await new sandbox.SpudHarness.Session({model,tools,inspect:true}).run('Review');
  assert.equal(result.calls,1);
  assert.equal(result.reason,'answered');
});
