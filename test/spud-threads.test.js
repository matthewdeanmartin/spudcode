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
