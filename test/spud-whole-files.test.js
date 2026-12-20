'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {parse}=require('../src/spud/whole-files');
const {options}=require('../src/spud/project-records');
const {summary,dispatchFailed}=require('../src/spud/metrics');
const Applets=require('../ui/applets');
const block=(name,text)=>name+'\n```js\n'+text+'\n```';
test('spreadsheet replies get the API without boilerplate and cannot overwrite the shell',async()=>{
  const app=Applets.create('data','site'),before=app.project.snapshot();
  const tools=Applets.toolbox(app,async()=>({ok:true,text:'passed'}));
  const {instructions,task,apply}=require('../src/spud/whole-files');
  assert.match(instructions(tools),/weights\.flat/);
  assert.doesNotMatch(instructions(tools),/Read vendor|index\.html|style\.css/);
  assert.doesNotMatch(task(tools,'Build'),/<!doctype|style\.css/i);
  const bad=['index.html','style.css','app.js'].map(p=>block(p,'bad')).join('\n');
  await assert.rejects(apply({tools,publicRoute:{candidate:async()=>true}},bad),e=>/Allowed files: app.js/.test(e.formatHint));
  assert.deepEqual(app.project.snapshot(),before);
});

test('reasoning-heavy truncation lowers effort only on the next default OpenRouter data retry',async()=>{
  for(const [mode,provider,explicit,tokens,want] of [
    ['tools','openrouter',undefined,4095,'low'],
    ['whole-files','openrouter',undefined,4095,'low'],
    ['whole-files','openrouter','high',4095,'high'],
    ['whole-files','openrouter',undefined,40,undefined],
    ['whole-files','local',undefined,4095,undefined]
  ]){
    const seen=[],app=Applets.create('data','site');
    const tools=Applets.toolbox(app,async()=>({ok:true,text:'passed'}));
    tools.checkOnSave=()=>true;
    const model={id:'fixture',provider,connect:async()=>'fixture',async chat(input,schemas,signal,sampling){
      seen.push(sampling?.reasoning?.effort);
      if(seen.length===1)return {message:{content:''},finish:'length',
        usage:{completion_tokens:4096,completion_tokens_details:{reasoning_tokens:tokens}}};
      if(mode==='tools')return {message:{tool_calls:[{id:'w',type:'function',function:{name:'write_file',
        arguments:JSON.stringify({path:'app.js',content:'fixed()'})}}]},finish:'tool_calls'};
      return {message:{content:block('app.js','fixed()')},finish:'stop'};
    }};
    const session=new Session({model,tools,maxTurns:2});
    session.options={editingMode:mode};
    session.tuning.sampling=explicit?{reasoning:{effort:explicit}}:{};
    await session.run('Fix the report');
    assert.deepEqual(seen,[explicit,want]);
    assert.equal(session.tuning.sampling.reasoning?.effort,explicit);
    assert.equal(app.project.read('app.js'),'fixed()');
  }
});

test('whole files require complete blocks, with each project path appearing at most once',()=>{
  const ok=block('app.js','const msg="hi";');
  assert.equal(parse(ok,['app.js'])['app.js'],'const msg="hi";');
  for(const bad of [ok+'\n'+ok,ok+'\ntext',ok+'\n'+block('../app.js','test'),ok.slice(0,-1),'write_file({})'])
    assert.throws(()=>parse(bad,['app.js']));
  assert.throws(()=>options({editingMode:'invalid'}));
  assert.equal(options({}).editingMode,undefined);
});
test('whole files send no tools, validate atomically, check, repair and support undo',async()=>{
  const app=Applets.create('website','site'),start=app.project.snapshot();
  const replies=[block('app.js','bad')+'\n'+block('other.js','bad'),block('app.js','broken()'),block('app.js','fixed()')];
  const inputs=[],events=[];
  const tools=Applets.toolbox(app,async job=>({ok:job.files['app.js']==='fixed()',text:'Browser result'}),false,false,{lint:async()=> 'Test lint'});
  const model={id:'offline',connect:async()=>'offline',chat:async(menus,tools)=>{
    inputs.push({messages:structuredClone(menus),tools});
    return {message:{content:replies.shift()},finish:'stop'};
  }};
  const s=new Session({model,tools,inspect:true,maxTurns:3,sink:e=>events.push(e)});
  s.options=options({editingMode:'whole-files'});
  const result=await s.run('Fix app');
  assert.equal(result.reason,'verified');
  assert.equal(result.calls,0);
  assert.equal(inputs.length,3);
  assert.ok(inputs.every(i=>!i.tools.length&&i.messages.every(m=>['system','user'].includes(m.role))));
  assert.doesNotMatch(inputs[1].messages.at(-1).content,/bad/);
  assert.match(inputs[2].messages.at(-1).content,/broken\(\)[\s\S]*Browser result[\s\S]*Test lint/);
  assert.equal(events.filter(e=>e.kind==='tool'&&e.origin==='automatic').length,2);
  assert.equal(app.project.read('app.js'),'fixed()');
  s.restore();
  assert.deepEqual(app.project.snapshot(),start);
});
test('three empty replies without work are ungraded, other failures retain grades',()=>{
  const reply={kind:'response',finish:'stop',message:{content:null}};
  const base={score:0,stopReason:'empty',events:[reply,reply,reply],trace:[{provider:'Example'}]};
  const r=summary(base);
  assert.equal(r.score,null);assert.equal(r.hosts,'Example');assert.ok(dispatchFailed(r));
  assert.equal(r.providerError,undefined);
  assert.equal(summary(r).score,null);
  for(const message of [{content:'Hello'},{tool_calls:[{}]},{refusal:'Refused'}]){
    assert.equal(summary({...base,events:[reply,reply,{...reply,message}]}).score,0);
  }
  assert.equal(summary({...base,stopReason:'invalid_format'}).outcome,'Invalid file format');
  assert.equal(summary({...base,stopReason:'answered',events:[{kind:'answer',text:'```html'}]}).outcome,'Code in answer, no save');
});

test('suite editing can add the requested store and uses the contract, without dispatching model tools',async()=>{
  const catalog=require('../src/spud/catalog');
  const project=catalog.scaffold('browser'),required='src/store.mjs';
  assert.ok(!project.names.includes(required));
  const tools={project,stack:'javascript',schemas:[{function:{name:'write_file'}}],worker:{},
    wholeFiles:{paths:[...project.names,required]},fileBrief:'Use Node.js.'};
  const contract={required:[required],async check(files){
    return files[required]==='fixed'?{ok:true,gate:'tests',text:'Passed'}:
      {ok:true,gate:'smoke',text:'Only starter tests ran'};
  }};
  const prompts=[],model={id:'stub',connect:async()=> 'stub',chat:async(messages,schemas)=>{
    assert.deepEqual(schemas,[]);
    prompts.push(messages.map(m=>m.content).join('\n'));
    return {message:{content:block(required,prompts.length===1?'stub':'fixed')}};
  }};
  const s=new Session({model,tools,contract,inspect:true,maxTurns:2});
  s.options={editingMode:'whole-files'};
  const result=await s.run('Make a store');
  assert.equal(result.reason,'verified');
  assert.equal(result.calls,0);
  assert.match(prompts[0],/src\/store\.mjs/);
  assert.match(prompts[1],/Only starter tests ran/);
  assert.equal(project.read(required),'fixed');
});
