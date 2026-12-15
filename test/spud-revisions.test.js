'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
test('undo and redo restore a whole turn without sharing stale verification',async()=>{
  const tools=await toolbox({mode:'workspace'});
  tools.project.write('a.py','one\nold');
  let count=0;
  const model={connect:async()=>'demo',chat:async()=>({message:count++?{content:'done'}:{
    tool_calls:['a','b'].map(id=>({id,function:{name:'write_file',arguments:JSON.stringify({path:id+'.py',content:'one\nnew'})}}))}})};
  const s=new Session({model,tools});
  await s.run('work');
  assert.match(s.revisions.diff(1),/Changed a.py @ 2\n- old\n\+ new\nAdded b.py/);
  s.verification={passed:true};
  s.restore();
  assert.deepEqual(tools.project.snapshot(),{'a.py':'one\nold'});
  assert.equal(s.verification,null);
  s.restore();
  assert.deepEqual(tools.project.names,['a.py','b.py']);
  assert.throws(()=>tools.project.replace({'bad/file.py':'oops'}));
  assert.deepEqual(tools.project.names,['a.py','b.py']);
  for(let i=0;i<20;i++){tools.project.write('a.py',String(i));s.revisions.capture('test')}
  assert.equal(s.revisions.list().length,12);
  assert.throws(()=>s.restore(1));
});
