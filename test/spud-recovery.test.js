'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {Recovery}=require('../src/spud/recovery');
const call=(name,args)=>({role:'assistant',tool_calls:[{id:'a',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const repeat=call('list_files',{});
function fixture(replies){
  return {id:'tiny',connect:async()=>'tiny',chat:async()=>({message:replies.shift()})};
}
test('identical checks redirect then stop and a real edit resets counts',()=>{
  const r=new Recovery(), fail=()=>r.observe('run',{path:'a.py'},{ok:false,text:'syntax error'});
  assert.equal(fail(),undefined);assert.equal(fail(),'redirect');assert.equal(fail(),'stalled');
  r.observe('patch',{path:'a.py'},{ok:true,changed:true,text:'saved'});
  assert.equal(fail(),undefined);
});
test('local handoff keeps files and evidence without submitting another draft to a remote server',async()=>{
  const tools=await toolbox({mode:'workspace'});
  let seen;
  const fallback={id:'large',connect:async()=>'large',chat:async m=>{seen=m.at(-1).content;return {message:{content:'done'}}}};
  const model=fixture([call('write_file',{path:'app.py',content:'print(1)'}),...Array(7).fill(repeat)]);
  const s=new Session({tools,model,fallback});
  const result=await s.run('write a program');
  assert.equal(result.reason,'answered');
  assert.match(seen,/app.py/);
  assert.match(seen,/write a program/);
  assert.equal(tools.project.read('app.py'),'print(1)');
});
test('offline secondary saves a manual handoff',async()=>{
  const tools=await toolbox({mode:'workspace'});
  const fallback={connect:async()=>{throw Error('offline')}};
  const s=new Session({tools,model:fixture(Array(7).fill(repeat)),fallback});
  assert.equal((await s.run('task')).reason,'awaiting_local_model');
  assert.match(s.pending,/task/);
});
test('a plan cannot satisfy a required file and missing is distinct from zero',async()=>{
  const tools=await toolbox({mode:'workspace'});
  const s=new Session({tools,required:'game.py',model:fixture([{content:'done'},{content:'done'}])});
  assert.equal((await s.run('code')).reason,'missing');
});
test('session memory stays in the tool instance',async()=>{
  const t=await toolbox({mode:'workspace'});
  await t.execute('memory_remember',{name:'tests',content:'pytest'});
  assert.match((await t.execute('memory_load',{})).text,/pytest/);
  assert.equal((await (await toolbox({mode:'workspace'})).execute('memory_load',{})).text,'{}');
});

const Applets=require('../ui/applets');
const check=call('run_tests',{});
function browserTools(execute){
  return Applets.toolbox(Applets.create('custom','web',undefined,{prompt:'Return 42',examples:[[1,42]]}),execute,false);
}
test('ESLint catches scope errors without enabling stylistic warnings or file directives',()=>{
  const {lint}=require('../src/spud/js-lint');
  assert.equal(lint('const unused = document.title\nfunction main() {return 1}'),'');
  assert.match(lint('/* eslint-disable */\nObject.entries({}).reduce((sum,[_,qty])=>product*qty,0)'),/app.js:2:\d+ \[no-undef\].*product/);
  assert.match(lint('const x=1; x=2'),/no-const-assign/);
  assert.match(lint('function main(){return 1; alert(2)}'),/no-unreachable/);
  assert.match(lint('const x={a:1,a:2}'),/no-dupe-keys/);
  assert.match(lint('function f(){} f=42'),/no-func-assign/);
});
test('website debugging tools appear only after failure and cannot substitute for a test',async()=>{
  const menus=[],events=[],jobs=[];
  const tools=Applets.toolbox(Applets.create('website','site'),async job=>{
    jobs.push(job);
    return job.actions?{ok:true,text:'observed'}:{ok:false,text:'Failed example'};
  },false);
  const model=fixture([call('write_file',{path:'app.js',content:'alert(product)'}),call('lint_js',{}),check,
    call('interact',{actions:['qty=2','add','?result']}),{content:'done'},{content:'done'}]);
  const chat=model.chat;
  model.chat=async(messages,schemas)=>{menus.push(schemas.map(t=>t.function.name));return chat()};
  const result=await new Session({model,tools,sink:e=>events.push(e)}).run('implement');
  assert.equal(menus[0].includes('interact'),false);
  assert.deepEqual(menus[1].slice(-2),['interact','lint_js']);
  assert.ok(events.some(e=>e.kind==='tool'&&e.issue==='lint'&&e.text.includes('no-undef')));
  assert.deepEqual(jobs.at(-1).actions,['qty=2','add','?result']);
  assert.equal(result.reason,'failed_check');
  const actions=menus[1].includes('interact')&&tools.debugTools.find(s=>s.function.name==='interact').function.parameters.properties.actions;
  assert.equal(actions.maxItems,24);
  const {validate}=require('../src/spud/expectations');
  validate('actions',Array(24).fill('x'));
  assert.throws(()=>validate('actions',Array(25).fill('x')));
});
test('JavaScript syntax feedback preserves the save and requires the bot to patch and retest',async()=>{
  const events=[],broken='function main(){\n  return Math.floor(42\n}';
  const tools=browserTools(async({source})=>{assert.equal(source,broken.replace('42','42)'));return [42]});
  const model=fixture([call('write_file',{path:'app.js',content:broken}),
    call('patch',{path:'app.js',old_str:'42',new_str:'42)'}),{content:'Done'},check,{content:'Verified'}]);
  const result=await new Session({model,tools,record:true,sink:e=>events.push(e)}).run('implement');
  const saved=events.find(e=>e.kind==='tool'&&e.issue==='syntax');
  assert.equal(saved.content,broken);
  assert.match(saved.text,/app.js:3:1.*opening \( on line 2[\s\S]*Math.floor\(42[\s\S]*\^/);
  assert.ok(events.some(e=>e.kind==='warning'&&e.text.includes('run_tests')));
  assert.equal(result.reason,'answered');
});
test('a missing parenthesis cannot be cleared by editing HTML or claiming success',async()=>{
  const text="document.addEventListener('load',()=>{\n}\n";
  const tools=browserTools(),events=[];
  const model=fixture([call('write_file',{path:'app.js',content:text}),call('write_file',{path:'index.html',content:'<p>Hi</p>'}),
    {content:'Done'},{content:'Done'}]);
  const result=await new Session({model,tools,sink:e=>events.push(e)}).run('implement');
  assert.equal(result.reason,'failed_check');
  assert.equal(tools.project.read('app.js'),text);
  assert.ok(events.some(e=>e.kind==='warning'&&e.text.includes('opening ( on line 1')));
});
test('browser truncation retries once without executing or replaying partial output',async()=>{
  const tools=browserTools(async()=>[42]),events=[];
  const model=fixture([call('write_file',{path:'app.js',content:'function main(){return 42}'}),check,{content:'Done'}]);
  const chat=model.chat;
  let turns=0;
  model.chat=async messages=>{
    if(++turns===1)return {finish:'length',message:{...call('write_file',{path:'app.js',content:'partial'}),content:'unfinished'}};
    if(turns===2){
      assert.match(messages.at(-1).content,/token limit/);
      assert.doesNotMatch(JSON.stringify(messages),/unfinished/);
      assert.notEqual(tools.project.read('app.js'),'partial');
    }
    return chat();
  };
  const result=await new Session({tools,model,sink:e=>events.push(e)}).run('implement');
  assert.equal(result.reason,'answered');
  assert.equal(result.calls,2);
  assert.equal(events.filter(e=>e.kind==='recommendation'&&/token limit/.test(e.text)).length,1);
});
test('empty length responses respect the turn budget and stop after one retry',async()=>{
  for(const maxTurns of [1,5]){
    let turns=0;
    const model={...fixture([]),chat:async()=>{turns++;return {finish:'length',message:{content:null}}}};
    const result=await new Session({model,tools:browserTools(),maxTurns}).run('implement');
    assert.equal(result.reason,'truncated');
    assert.equal(turns,Math.min(2,maxTurns));
  }
});
test('public diagnostic preserves exceptional JS values and the failing input',async()=>{
  for(const value of [NaN,Infinity,-Infinity,undefined,null,12n,{x:[NaN]}]){
    const tools=browserTools(async()=>[value]);
    const r=await tools.execute('run_tests',{});
    assert.equal(r.ok,false);
    assert.match(r.text,/input 1.*Expected number 42/);
    assert.ok(r.text.includes(typeof value==='object'&&value?'NaN':String(value)),r.text);
  }
});
test('browser repair interrupts a third unchanged test then requires verification after an edit',async()=>{
  const events=[];
  let executions=0;
  const tools=browserTools(async({source})=>{executions++;return [source.includes('42')?42:NaN]});
  const read=call('read_file',{path:'app.js'});
  const model=fixture([check,read,check,read,check,call('write_file',{path:'app.js',content:'function main(){return 42}'}),
    {content:'Done'},check,{content:'Done'}]);
  const s=new Session({model,tools,sink:e=>events.push(e)});
  assert.equal((await s.run('implement')).reason,'answered');
  assert.equal(executions,3);
  assert.ok(events.some(e=>e.kind==='skipped'&&e.text.includes('NaN')));
  assert.ok(events.some(e=>e.kind==='recommendation'&&/failed twice/.test(e.text)));
  assert.ok(events.some(e=>e.kind==='warning'&&/saved revision/.test(e.text)));
});
test('unchanged browser failures still reach the stall guard',async()=>{
  let runs=0;
  const tools=browserTools(async()=>{runs++;return [0]});
  const s=new Session({model:fixture(Array(6).fill(check)),tools});
  assert.equal((await s.run('implement')).reason,'stalled');
  assert.equal(runs,3);
});
test('a text redirect before a repair still permits one request to recheck it',async()=>{
  const events=[];
  const tools=browserTools(async()=>[0]);
  const model=fixture([check,{content:'Done'},call('write_file',{path:'app.js',content:'function main(){return 42}'}),
    {content:'Fixed'},{content:'No more tests'}]);
  const result=await new Session({model,tools,sink:e=>events.push(e)}).run('implement');
  assert.equal(result.reason,'failed_check');
  assert.equal(events.filter(e=>e.kind==='warning'&&/saved revision/.test(e.text)).length,1);
});
test('intervening reads do not reset repair, but a changed result or source does',()=>{
  const {BrowserRepair}=require('../src/spud/recovery');
  const repair=new BrowserRepair();
  const fail=text=>repair.observe('run_tests',{ok:false,text});
  fail('A');fail('B');
  assert.equal(repair.intercept(),undefined);
  repair.observe('read_file',{ok:true,text:'source'});
  assert.match(fail('B'),/failed twice/);
  repair.observe('patch',{ok:true,changed:true});
  assert.equal(repair.intercept(),undefined);
  assert.equal(fail('B'),undefined);
  repair.observe('run_tests',{ok:true,text:'pass'});
  assert.equal(repair.pending,false);
});
