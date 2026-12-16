'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {toolbox}=require('../src/spud/tools');
const {catalog}=require('../src/spud/catalog');
test('each starter has a bounded opt-in guide and only supported tool suggestions',async()=>{
  for(const {id} of catalog){
    const tools=await toolbox({mode:'workspace',template:id});
    tools.teach=false;
    const plain=tools.brief;
    tools.teach=true;
    assert.ok(tools.guidance.length>60&&tools.guidance.length<450);
    assert.equal(tools.brief,tools.guidance+plain);
    for(const name of ['debugging','tdd']){
      const r=await tools.execute('use_skill',{name});
      assert.ok(r.ok);
      assert.doesNotMatch(r.text,/tdd_loop|run_tests|---/);
    }
  }
});

test('X-ray distinguishes shell commands from direct execution and records diagnostics',async()=>{
  const {Session}=require('../src/spud/session');
  const events=[];
  const tools={worker:{execute:async()=>({status:1,stderr:'fixture error'})}};
  new Session({inspect:true,tools,sink:e=>events.push(e)});
  await tools.worker.execute({command:'fixture',project:{'x.py':'private'}});
  await tools.worker.execute({path:'x.py'});
  assert.equal(events[0].shell,'bash --noprofile --norc -c');
  assert.equal(events[1].output.stderr,'fixture error');
  assert.equal(events[2].shell,'direct');
  assert.deepEqual(events[0].files,['x.py']);
  assert.ok(!JSON.stringify(events).includes('private'));
});
