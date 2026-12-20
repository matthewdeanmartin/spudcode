'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {unzipSync}=require('fflate');
const {project}=require('../ui/modular');
const {Session}=require('../src/spud/session');
const {create,toolbox}=require('../ui/applets');
const {options}=require('../src/spud/project-records');
const {reduceContext}=require('../src/spud/unguided');
test('modular websites cross the old limits, read ranges, search and export nested files',async()=>{
  const p=project();
  for(let i=0;i<55;i++)p.write('src/features/x'+i+'.js','// hello\n'+' '.repeat(10000));
  assert.equal(require('../src/spud/js-lint').lint(p.read('app.js'),true),'');
  assert.equal(require('../src/spud/recovery').syntaxError(p.read('app.js'),true),undefined);
  assert.match(p.list(),/x54.js · 10009 bytes · 2 lines/);
  assert.equal(p.range('src/features/x18.js',1,1),'// hello');
  assert.equal(p.search('hello').length,31);
  const artifact=require('../src/spud/artifacts');
  const {files}=artifact.validate({files:p.snapshot(),target:'site',task:'modular'});
  assert.deepEqual(Object.keys(unzipSync(Buffer.from(artifact.zip(files),'base64'))),p.names);
  assert.match(await require('../src/spud/artifact-site').site(files),/querySelector/);
  assert.throws(()=>create('website','site',files));
});
test('atomic edits protect required files, size limits, paths and existing content',()=>{
  const p=project(),before=p.snapshot();
  for(const path of ['../x.js','SRC/a.js','src/a/../../b.js','src//x.js','src/count.js/a.js','con.js','x.exe','/host.js','a\\b.js','src/a.js\n']){
    assert.throws(()=>p.write(path,'data'),path);
  }
  for(const op of [{op:'remove',path:'style.css'},{op:'move',path:'src/count.js',to:'app.js'},
    {op:'patch',path:'app.js',from:'absent',to:'fail'},{op:'write',path:'a.js',content:'x'.repeat(131073)}]){
    assert.throws(()=>p.apply([{op:'write',path:'other.js',content:'x'},op]));
    assert.deepEqual(p.snapshot(),before);
  }
  assert.throws(()=>p.apply(Array.from({length:125},(_,i)=>({op:'write',path:i+'.js',content:''}))),/128/);
  assert.throws(()=>p.apply(Array.from({length:8},(_,i)=>({op:'write',path:i+'.js',content:'x'.repeat(131072)}))),/1 MiB/);
  p.apply([{op:'move',path:'src/count.js',to:'lib/count.js'},{op:'patch',path:'app.js',from:'./src/',to:'./lib/'}]);
  assert.match(p.read('app.js'),/lib/);
  p.apply([{op:'remove',path:'lib/count.js'}]);
  assert.throws(()=>p.read('lib/count.js'));
});
test('script privileges, compact tools, investigation and rejected worker responses',async()=>{
  const tools=toolbox(create('modular','site'),async()=>({ops:[{op:'remove',path:'index.html'}]}));
  const session=new Session({tools,strategy:'agent'});
  const menu=()=>session.availableTools.map(t=>t.function.name);
  assert.ok(menu().includes('edit_files')&&!menu().includes('transform'));
  await assert.rejects(tools.execute('transform',{source:'x'},undefined,'agent'),/unavailable/);
  const schema=session.availableTools.find(t=>t.function.name==='edit_files').function;
  const operations=[{op:'write',path:'src/notes.txt',content:'draft'},{op:'move',path:'src/notes.txt',to:'notes.txt'}];
  const {prepare}=require('../src/spud/arguments');
  const {args}=prepare(JSON.stringify({operations}),schema,tools,false);
  assert.ok((await tools.execute('edit_files',args,undefined,'agent')).changed);
  assert.equal(tools.project.read('notes.txt'),'draft');
  assert.throws(()=>prepare({operations:[{op:'write',path:'x.js'}]},schema,tools,false),/Expected text/);
  session.setStrategy('investigate');
  assert.deepEqual(menu(),['list_files','read_file','search','find_references']);
  session.setStrategy('agent-scripts');
  assert.ok(menu().includes('transform'));
  const before=tools.project.snapshot();
  await assert.rejects(tools.execute('transform',{source:'x'},undefined,'agent-scripts'),/Keep/);
  assert.deepEqual(tools.project.snapshot(),before);
  session.options={browser:{compact:true}};
  assert.deepEqual(menu(),['list_files','read_file','write_file','patch','run_tests']);
});
test('context reduction preserves goal, note and complete recent call groups',()=>{
  const goal={role:'user',content:'Build a table'};
  const group=(id,text)=>[{role:'assistant',tool_calls:[{id}]},{role:'tool',tool_call_id:id,content:text}];
  const recent=group(2,'newest');
  const messages=[{role:'system',content:'rules'},goal,...group(1,'x'.repeat(3000)),...recent];
  assert.ok(reduceContext(messages,goal,500,'Keep sorting'));
  assert.match(messages[1].content,/Build a table.*Keep sorting/s);
  assert.deepEqual(messages.slice(2),recent);
});
test('the last paid response can save work and cannot trigger another inference',async()=>{
  const tools=toolbox(create('modular','site')),events=[];
  let calls=0;
  const model={id:'fixture',provider:'openrouter',connect:async()=>'fixture',async chat(){
    calls++;
    return {message:{tool_calls:[{id:'edit',type:'function',function:{name:'write_file',
      arguments:JSON.stringify({path:'plan.md',content:'done'})}}]},usage:{cost:0.12},budgetStop:'Spend limit reached.'};
  }};
  const session=new Session({model,tools,strategy:'agent',sink:e=>events.push(e)});
  assert.equal((await session.run('Write the plan')).reason,'spend_limit');
  assert.equal(calls,1);
  assert.equal(tools.project.read('plan.md'),'done');
  assert.equal(require('../src/spud/threads').Threads.timing(events,false).cost,0.12);
  assert.ok(events.some(e=>e.kind==='warning'&&/Spend limit/.test(e.text)));
});
test('invalid task limits and interaction checks are rejected',()=>{
  for(const browser of [{minutes:0},{context:1},{turns:1.2},{cost:-1},{checks:'invalid'},{checks:'["add"]'}])
    assert.throws(()=>options({browser}));
  assert.equal(options({browser:{checks:'["add","!result=1"]'}}).browser.checks,'["add","!result=1"]');
});
test('the broker enforces request and spend limits, including missing costs, without switching providers',async()=>{
  for(const [provider,cost] of [['openrouter',0.03],['openrouter',undefined],['local',undefined]]){
    const broker=require('../src/spud/browser-turn').turns();
    let count=0;
    const session={name:'App',threads:{active:1},runtime:{task:'modular',target:'site'},options:{browser:{turns:3,cost:0.05}},
      tools:toolbox(create('modular','site')),history:[],model:{id:'mock',provider,async chat(){count++;return {usage:{cost}}}}};
    const {id}=broker.start(session,{name:'App',active:1,provider,selected:'mock'});
    const chat=()=>broker.handle(session,'/browser-chat',{id,messages:[],tools:[],events:[]});
    const n=provider==='local'?3:cost?2:1;
    for(let i=0;i<n;i++)await chat();
    await assert.rejects(chat(),/limit|report cost/);
    assert.equal(count,n);
    await broker.handle(session,'/browser-abort',{id});
  }
});
