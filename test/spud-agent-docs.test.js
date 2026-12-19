'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {generate,checkoutIndex}=require('../scripts/agent-docs.cjs');
const {matches,read,serve}=require('../src/spud/handbook');
const {toolbox}=require('../src/spud/tools');
const skills=require('../src/spud/skills');
const {catalog}=require('../src/spud/catalog');

test('each published index resolves to complete local documents in both editions',()=>{
  for(const pages of [false,true]){
    const files=generate(pages);
    const targets=Array.from(files['llms.txt'].matchAll(/\]\(([^)]+)\)/g),m=>m[1]);
    assert.deepEqual(new Set(targets),new Set(Object.keys(files).filter(f=>f!=='llms.txt')));
    for(const target of targets){
      assert.ok(files[target].trim(),target);
      if(pages)assert.ok(!target.startsWith('.'),target);
      else assert.ok(matches('/'+target),target);
    }
    assert.doesNotMatch(files['llms-full.txt'],/<!-- quick-help -->|<TourList|<CliCast|<video|\[object Object\]/);
    assert.match(files['docs/help-glossary.md'],/Directed acyclic graph/);
    assert.match(files['docs/help-projects.md'],/Meeting cost calculator/);
    assert.match(files['docs/tour.md'],/\(\.\/media\/tip.webm\)/);
    const manifest=JSON.parse(files['spudcode-capabilities.json']);
    assert.deepEqual(manifest.templates.map(t=>t.id),catalog.map(t=>t.id));
    assert.deepEqual(manifest.skills.callable,skills.names);
    if(!pages){
      assert.deepEqual(read().agents,files);
      const index=fs.readFileSync(path.join(__dirname,'../llms.txt'),'utf8').replaceAll('\r\n','\n');
      assert.equal(index,checkoutIndex(files['llms.txt']));
      for(const [,target] of index.matchAll(/\]\(([^)]+)\)/g))assert.ok(fs.existsSync(path.join(__dirname,'..',target)),target);
    }
  }
});

test('offline server returns indexed files verbatim, excludes arbitrary repository files',async t=>{
  const server=require('node:http').createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port+'/';
  for(const [file,text] of Object.entries(read().agents)){
    const response=await fetch(base+file+'?v=1');
    assert.equal(response.status,200,file);
    assert.match(response.headers.get('content-type'),/^(text\/(plain|markdown)|application\/json)/);
    assert.equal(await response.text(),text,file);
  }
  for(const file of ['docs/package.json','.agents/skills/get-models/scripts/gguf.py','skills/README.md','operator-skills/unknown/SKILL.md']){
    assert.equal((await fetch(base+file)).status,404);
  }
});

test('the advertised guides are bounded and operating reflects edit-only constraints',async()=>{
  const tools=await toolbox({mode:'workspace',template:'flask'});
  const schema=tools.schemas.find(s=>s.function.name==='use_skill');
  assert.deepEqual(schema.function.parameters.properties.name.enum,skills.names);
  for(const name of skills.micro){
    const {text}=await tools.execute('use_skill',{name});
    assert.ok(text.length>0&&Buffer.byteLength(text)<=400,name);
    assert.doesNotMatch(text,/---|description:/);
    assert.ok(!tools.brief.includes(text));
  }
  for(const {id} of catalog)assert.ok(Buffer.byteLength(skills.guide(id))<=400,id);
  const {text}=await tools.execute('use_skill',{name:'operating'});
  assert.match(text,/Edit only/);
  assert.doesNotMatch(text,/run_tests|run_gate|bash/);
  for(const file of tools.contract.required)assert.ok(text.includes(file));
  await assert.rejects(tools.execute('use_skill',{name:'../spud-flask'}),/Choose one/);
  assert.equal((await toolbox({mode:'draft'})).schemas.length,0);
});

test('the operating guide follows available execution gates',()=>{
  const schemas=[{function:{name:'run_tests'}},{function:{name:'run_gate',parameters:{properties:{gate:{enum:['stability']}}}}}];
  assert.match(skills.lookup('operating',schemas),/run_tests/);
  assert.doesNotMatch(skills.lookup('operating',schemas),/Edit only|examples, stability/);
  schemas[1].function.parameters.properties.gate.enum.push('examples');
  assert.match(skills.lookup('operating',schemas),/stability, examples/);
});

test('headless guide retrieval uses the bundled index and rejects unknown names',()=>{
  const {spawnSync}=require('node:child_process');
  const cli=(...args)=>spawnSync(process.execPath,[path.resolve(__dirname,'../scripts/handbook.cjs'),'--read',...args],{encoding:'utf8',timeout:5000});
  assert.equal(cli().stdout,read().agents['llms.txt']);
  assert.equal(cli('docs/agents/runtime.md').stdout,read().agents['docs/agents/runtime.md']);
  assert.equal(cli('../package.json').status,1);
});

test('a session can request its operating guide without adding the body to every prompt',async()=>{
  const {Session}=require('../src/spud/session');
  const tools=await toolbox({mode:'workspace'});
  const turns=[];
  const model={connect:async()=>'fixture',chat:async(messages,menu)=>{
    turns.push(structuredClone({messages,menu}));
    if(turns.length===1)return {message:{tool_calls:[{id:'guide',type:'function',function:{name:'use_skill',arguments:JSON.stringify({name:'operating'})}}]}};
    return {message:{content:'Execution is unavailable here.'}};
  }};
  await new Session({tools,model,maxTurns:3}).run('What can this session verify?');
  assert.ok(turns[0].menu.some(t=>t.function.name==='use_skill'));
  assert.doesNotMatch(turns[0].messages[0].content,/Base tools/);
  assert.match(turns[1].messages.find(m=>m.role==='tool').content,/Edit only/);
});
