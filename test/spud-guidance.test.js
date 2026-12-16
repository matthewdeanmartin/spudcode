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
