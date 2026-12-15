'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {adapter}=require('../bench/router');

test('real model entry points skip CI before looking for config',()=>{
  for(const [file,flag] of [['bench/router.js','CI'],['test/e2e_smoke.js','GITHUB_ACTIONS']]){
    const env={...process.env,[flag]:'true'};
    delete env.NODE_TEST_CONTEXT;
    assert.match(execFileSync(process.execPath,[file],{env,encoding:'utf8'}),/Skipped/);
  }
});
test('only the fixed OpenRouter endpoint receives authorization',async()=>{
  const model=adapter('demo','fake-test-value',async(url,opt)=>{
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(opt.redirect,'error');
    assert.equal(opt.headers.Authorization,'Bearer fake-test-value');
    assert.deepEqual(JSON.parse(opt.body),{model:'demo',messages:[],tools:[{}],stream:false});
    return {ok:false,status:401,json:async()=>({error:{message:'fake-test-value',code:401}})};
  });
  await assert.rejects(model.chat([],[{}]),/^Error: OpenRouter failure 401 code 401$/);
  assert.doesNotMatch(JSON.stringify(model.trace),/fake-test-value/);
});
