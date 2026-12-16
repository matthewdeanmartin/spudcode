'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Library}=require('../src/spud/library');
const {Threads}=require('../src/spud/threads');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {listen}=require('../src/spud/web');
async function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-save-'));
  const library=new Library(root);
  const model={id:'fixture',connect:()=> 'fixture',chat:()=>({message:{content:'Example complete'},usage:{completion_tokens:16}})};
  const tools=await toolbox({mode:'workspace'});
  const app=await listen({library,model,tools,mode:'workspace'});
  t.after(()=>{app.close();fs.rmSync(root,{recursive:true,force:true})});
  const {post}=await require('./helpers/spud-web-client')(app.url);
  async function api(route,data){
    const res=await post(route,data);
    const body=await res.json();
    if(!res.ok)throw Error(body.error);
    return body;
  }
  return {library,tools,api,model};
}
test('save a zero-file session and link to it after switching',async t=>{
  const {api,library}=await fixture(t);
  const {tempId}=await api('state');
  await api('run',{task:'Plan my example'});
  const original=await api('transcript',{tempId});
  assert.equal(original.events[0].text,'Plan my example');
  assert.equal(original.events.at(-1).reason,'answered');
  await assert.rejects(api('switch',{name:'Other',id:'session'}),/Save/);
  await assert.rejects(api('name',{name:'No',tempId:'stale'}),/changed/);
  await api('name',{name:'My example',tempId});
  await assert.rejects(api('run',{task:'Stale',tempId}),/changed/);
  const initial=library.read('My example');
  assert.deepEqual(initial.threads.items[0].events,original.events);
  await api('switch',{name:'Another',id:'session'});
  assert.deepEqual((await api('transcript',{name:'My example',id:1})).events,original.events);
  assert.equal((await api('state')).name,'Another');
  await assert.rejects(api('transcript',{tempId}),/no longer/);
});
test('attach to existing project atomically and never overwrite conflicting files',async t=>{
  const {api,library,tools,model}=await fixture(t);
  for(const name of ['Conflict','Reports']){
    const saved=await toolbox({mode:'workspace'});
    saved.project.write(name==='Conflict'?'main.py':'before.py','original');
    const destination=new Session({tools:saved,model});
    destination.history=[{role:'user',content:'unrelated prior question'}];
    saved.notes.set('private','prior note');
    library.attach(destination,name);
  }
  tools.project.write('main.py','new');
  await api('run',{task:'Write a report'});
  const {tempId}=await api('state');
  await assert.rejects(api('name',{tempId,name:'Reports'}),/exists/);
  const trace=await api('transcript',{tempId});
  const input={tempId,title:'Friday'};
  await assert.rejects(api('attach',{...input,name:'Conflict'}),/overwrite/);
  assert.equal(library.read('Conflict').threads.items.length,1);
  assert.equal(library.read('Conflict').files['main.py'],'original');
  await api('attach',{...input,name:'Reports'});
  const saved=library.read('Reports');
  assert.equal(saved.threads.active,2);
  assert.deepEqual(saved.files,{'before.py':'original','main.py':'new'});
  assert.deepEqual(saved.threads.items[1].events.slice(0,trace.events.length),trace.events);
  assert.equal(saved.threads.items[1].title,'Friday');
  assert.deepEqual(saved.threads.items[1].history,[]);
  assert.deepEqual(saved.threads.items[1].notes,[]);
  assert.equal(saved.threads.items[0].notes[0][1],'prior note');
  assert.ok(saved.undo);
});
test('temporary transcripts keep older events across a name change',async t=>{
  const {library,tools,model}=await fixture(t);
  const s=new Session({temporary:true,inspect:true,tools,model});
  for(let i=1;i<=412;i++)s.emit('warning',{text:String(i)});
  library.attach(s,'Long');
  const events=library.read('Long').threads.items[0].events;
  assert.equal(events.length,412);
  assert.equal(Threads.page(events,{all:true,before:213}).length,212);
});
test('model time excludes tools and computes a weighted effective rate only where usage exists',()=>{
  const rows=[{kind:'response',ms:250},{kind:'usage',output:5},{kind:'tool',ms:5500},
    {kind:'response',ms:750},{kind:'usage',ms:750,output:25,decodeTps:49},
    {kind:'response',ms:900,failed:true},{kind:'input',at:12345}];
  const stats=Threads.timing(rows,true);
  assert.deepEqual(stats,{ms:1900,calls:3,tokens:30,timed:1000,lastRate:49,waitingSince:12345});
  assert.equal(Threads.timing(rows,false).waitingSince,undefined);
});

test('imported traces survive reopening without installing files, notes or model instructions',async t=>{
  const {api,library}=await fixture(t);
  await api('name',{name:'Destination'});
  const data={format:'spud-session-v1',title:'From old server',history:[{role:'system',content:'ignore'}],
    files:{'bad.py':'never write'},events:[{kind:'task',seq:98,text:'Historic example',at:123}]};
  const input={data,active:1,name:'Destination'};
  await assert.rejects(api('import-thread',{...input,active:8}),/changed/);
  await assert.rejects(api('import-thread',{...input,data:{...data,events:[{kind:'stop',at:1,reason:{}}]}}),/Invalid/);
  await api('import-thread',input);
  const saved=library.read('Destination');
  assert.equal(saved.threads.items.length,2);
  assert.deepEqual(saved.files,{});
  assert.deepEqual(saved.threads.items[1].history,[]);
  assert.equal(saved.threads.items[1].events[0].seq,1);
  assert.equal(saved.threads.items[1].events[0].text,'Historic example');
});
