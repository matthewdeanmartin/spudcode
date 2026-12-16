'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {toolbox}=require('../src/spud/tools');
const {Session}=require('../src/spud/session');
const {Library}=require('../src/spud/library');
async function fixture(t,template){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-thread-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const library=new Library(root);
  return async reopen=>{
    const tools=await toolbox({mode:'workspace',template});
    const model={connect:()=> 'fixture',chat:()=>({message:{content:'Answer'}})};
    const session=new Session({tools,model});
    library.attach(session,'Notebook',reopen?library.read('Notebook'):null);
    return session;
  };
}
test('sessions share revisions, isolate conversation context and retain stale transcripts',async t=>{
  const open=await fixture(t,'flask');
  const s=await open();
  await s.run('First task');
  s.changeThread({op:'new',title:'Second'});
  assert.deepEqual(s.history,[]);
  s.manualEdit('app/__init__.py',()=>s.tools.project.write('app/__init__.py','# changed'));
  const b=await open(true);
  b.changeThread({op:'open',id:1});
  assert.deepEqual(b.history,[]);
  assert.equal(b.threads.current.events[0].text,'First task');
  assert.match(b.threads.current.events.at(-1).text,/files changed/);
  assert.equal(b.tools.project.read('app/__init__.py'),'# changed');
  b.changeThread({op:'archive'});
  assert.equal(b.threads.active,2);
  b.changeThread({op:'rename',title:'Renamed'});
  assert.equal((await open(true)).threads.current.title,'Renamed');
});
test('Session Project persists without file tools and bounds context separately from event history',async t=>{
  const open=await fixture(t,'session');
  const s=await open();
  assert.deepEqual(s.tools.schemas,[]);
  for(let i=0;i<5;i++)await s.run('Long '+i+'x'.repeat(3000));
  const b=await open(true);
  assert.equal(b.history.length,6);
  assert.equal(b.history[0].content.length,2048);
  assert.equal(b.threads.current.events[0].text.length,3006);
  assert.equal(b.tools.chat,true);
});

test('installed web sessions bind a file request to its project and reject stale turns',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-web-threads-'));
  const library=new Library(root),requests=[];
  const model={id:'fixture',connect:()=> 'fixture',chat(messages,schemas){
    requests.push([messages.at(-1).content,schemas.length]);
    return {message:{content:'Reviewed'}};
  }};
  const tools=await toolbox({mode:'workspace'});
  const app=await require('../src/spud/web').listen({library,model,tools,mode:'workspace'});
  t.after(()=>{app.close();fs.rmSync(root,{recursive:true,force:true})});
  const {origin,hash}=new URL(app.url);
  const exchange=()=>fetch(origin+'/bootstrap',{method:'POST',headers:{origin,authorization:'Bearer '+hash.slice(1),'content-type':'application/json'},body:'{}'});
  const response=await exchange();
  const {prefix}=await response.json();
  const cookie=response.headers.get('set-cookie').split(';')[0];
  const post=(path,input={})=>fetch(origin+prefix+path,{method:'POST',
    headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(input)});
  const ok=async(path,input)=>{
    const r=await post(path,input);
    const data=await r.json();
    assert.ok(r.ok,data.error);
    return data;
  };
  await ok('switch',{id:'browser',name:'Demo'});
  assert.equal((await post('provider',{endpoint:'https://example.org/v1'})).status,400);
  await ok('guidance',{name:'Demo',enabled:true});
  const ask={name:'Demo',active:1,path:'src/main.mjs',task:'Review'};
  await ok('run',ask);
  const first=await ok('state');
  assert.equal(first.active,1);
  assert.equal(first.teach,true);
  const trace=(await ok('transcript',{id:1})).events;
  assert.match(trace.find(e=>e.kind==='input').messages[0].content,/Keep DOM wiring/);
  assert.equal(trace.find(e=>e.kind==='response').message.content,'Reviewed');
  assert.ok(!first.events.some(e=>e.messages||e.message));
  assert.equal(first.events.at(-1).reason,'answered');
  assert.match(requests[0][0],/Focus file: src\/main.mjs/);
  assert.ok(requests[0][1]>0);
  await ok('thread',{op:'new',title:'Next'});
  assert.equal((await post('run',ask)).status,400);
  await ok('switch',{id:'session',name:'Notebook'});
  await ok('run',{name:'Notebook',active:1,task:'Hi'});
  assert.deepEqual(requests[1],['Hi',0]);
  await ok('switch',{open:true,name:'Demo'});
  assert.equal((await ok('state')).active,2);
  assert.equal((await ok('transcript',{id:1})).events.at(-1).reason,'answered');
});

test('reopening a project preserves its original scaffold across template upgrades',async t=>{
  const open=await fixture(t,'flask');
  const a=await open();
  const path='app/__init__.py';
  const old='# older scaffold';
  a.tools.contract.baseline.files[path]=old;
  a.tools.project.write(path,old);
  a.persist();
  const b=await open(true);
  const r=await b.tools.contract.check(b.tools.project.snapshot(),async()=>({status:0,stdout:'1 passed'}));
  assert.equal(r.gate,'scaffold');
});

test('memory tools cannot read notes from another conversation',async t=>{
  const open=await fixture(t,'bash'),s=await open();
  await s.tools.execute('memory_remember',{name:'task',content:'write a script'});
  s.changeThread({op:'new',title:'Other'});
  assert.equal((await s.tools.execute('memory_load',{})).text,'{}');
  const reopened=await open(true);
  reopened.changeThread({op:'open',id:1});
  assert.match((await reopened.tools.execute('memory_load',{})).text,/write a script/);
});

test('conversation windows retain earlier pages and never skip a burst of events',()=>{
  const {Threads}=require('../src/spud/threads');
  const rows=Array.from({length:502},(_,i)=>({seq:i+1,args:'private'}));
  assert.deepEqual(Threads.page(rows,{})[0],{seq:303});
  assert.equal(Threads.page(rows,{before:303})[0].seq,103);
  assert.equal(Threads.page(rows,{after:1})[0].seq,2);
  assert.equal(Threads.page(rows,{after:1}).at(-1).seq,201);
});
