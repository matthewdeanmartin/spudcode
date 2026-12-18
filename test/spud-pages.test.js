'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
const {build}=require('../scripts/pages.cjs');
test('public artifact excludes private data and supplies working integrity attributes',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pages-check-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const out=build(dir);
  assert.equal(Object.keys(out).length,27);
  assert.match(out['index.html'],/connect-src 'none'/);
  for(const file of ['front.js','eliza.js','demo.js','help.js','tool-report.js','routes.js','milestones.js','milestone-report.js']){
    assert.doesNotMatch(out[file].toString(),/LanguageModel|fetch\(|XMLHttpRequest|WebSocket/);
  }
  for(const [file,bytes] of Object.entries(out)){
    assert.doesNotMatch(file,/\.env|\.lock|node_modules|backend|^web.js/);
    if(/\.(css|js)$/.test(file))assert.ok(out['index.html'].includes(createHash('sha384').update(bytes).digest('base64')));
  }
  assert.deepEqual(out['app.js'],fs.readFileSync(path.join(__dirname,'../ui/app.js')));
  assert.doesNotMatch(out['data.js'],/sk-or-|OPENROUTER_API_KEY|node_modules|Bearer |[A-Z]:\\\\/);
  fs.writeFileSync(path.join(dir,'private.txt'),'Unexpected');
  assert.throws(()=>build(dir),/Unexpected/);
});

test('the walkthrough catalog, written guide and playable media ship together',()=>{
  const stories=require('../scripts/demos/stories.cjs');
  const guide=require('../scripts/demos/guide.cjs');
  assert.equal(fs.readFileSync('docs/tour.md','utf8').replaceAll('\r\n','\n'),guide);
  for(const story of stories){
    assert.ok(story.steps.length&&story.guide.length);
    for(const ext of ['png','webm'])assert.ok(fs.statSync('docs/public/media/'+story.id+'.'+ext).size>1000);
  }
  for(const id of ['practice','template','ollama','tip','python','wasm','docker','job','compare','challenge','continue','export','replay']){
    assert.ok(stories.some(s=>s.id===id),id);
  }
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

test('public replay strips private X-ray fields and preserves TDD outcomes',()=>{
  const {redact}=require('../scripts/public-traces.cjs');
  const events=['input','response','execution','result','tool','stage'].map((kind,i)=>({
    at:100+i,kind,args:{secret:'private'},message:'private',text:'TDD 1 · red · private',stage:'red',name:'patch',
    target:'private',content:'private',output:{text:'private'}
  }));
  assert.deepEqual(redact(events),[
    {kind:'tool',at:4,name:'patch',target:'',ok:false,changed:false,issue:'Workflow blocked edit'},
    {kind:'stage',at:5,stage:'red'}
  ]);
});

test('TDD replay set is complete and safe to serve standalone',()=>{
  const rows=require('../ui/tdd-runs.json');
  assert.equal(new Set(rows.map(r=>r.id)).size,20);
  for(const app of ['dating','kiosk']){
    const part=rows.filter(r=>r.app===app);
    assert.equal(part.length,10);
    assert.equal(new Set(part.map(r=>r.model)).size,10);
    for(const row of part){
      assert.equal(row.tag,'spud-s27');
      assert.equal(row.mode,'TDD');
      assert.ok(row.events.every(e=>['usage','warning','tool','stage','stop','restore','error'].includes(e.kind)));
      assert.doesNotMatch(JSON.stringify(row),/"(args|inputText|text|command|prompt|files|initial|messages|message|content|tools|outputText)":/);
    }
  }
});
