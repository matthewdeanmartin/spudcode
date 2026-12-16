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

test('Eliza repairs a rejected edit through the Pages session with no host tools',async()=>{
  const vm=require('node:vm'),log=[];
  const choices=[0,0.9,0,0];
  const sandbox={AbortController,AbortSignal,TextEncoder,crypto:globalThis.crypto,performance,
    setTimeout:callback=>callback(),Math:Object.assign(Object.create(Math),{random:()=>choices.shift()??0})};
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(require('../scripts/browser-session.cjs')(),sandbox);
  vm.runInContext(fs.readFileSync('ui/eliza.js','utf8'),sandbox);
  const prompt='Print potato!',session=sandbox.elizaRun(prompt,line=>log.push(line),()=>{});
  const result=await session.run(prompt);
  assert.equal(result.reason,'answered',log.join('\n'));
  assert.equal(result.verification.ok,true);
  assert.match(log.join('\n'),/No exact match[\s\S]*✓ apply_diff/);
  assert.equal(session.tools.project.snapshot()['main.js'],'console.log("Potato!");');
});
