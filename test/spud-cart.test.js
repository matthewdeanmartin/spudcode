'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {trial,suites}=require('../bench/office/web/run');
const {quote}=require('../bench/office/web/cart-campaign');
test('pilot price guard rejects unsupported routes, caps text prices and reserves cache and reasoning charges',()=>{
  const m={supported_parameters:['tools'],pricing:{prompt:'0.000000042',completion:'0.00000012',internal_reasoning:'0.0000001',input_cache_write:'0.0000002'}};
  assert.throws(()=>quote({}));
  const {limits,reserve}=quote(m);
  assert.deepEqual(limits.provider.max_price,{prompt:0.042,completion:0.12,request:0});
  assert.ok(reserve>=0.0192+4096*0.00000022);
  m.pricing.request='1';
  assert.throws(()=>quote(m));
});
test('paired comparisons exclude missing grades and count real zeroes',()=>{
  const {matched}=require('../bench/office/web/cart-report');
  const rows=['baseline','guided','agent-scripts'].flatMap(condition=>
    ['qwen/qwen4-35b-a3b','mistralai/mistral-5-nano'].map((model,i)=>({
      task:'stock',model,condition,max:9,score:i?(condition==='guided'?null:9):0,seconds:12,reported_usd:'0.01'
    })));
  assert.deepEqual(matched(rows,'stock').map(r=>[r.count,r.points,r.possible]),[[1,0,9],[1,0,9],[1,0,9]]);
  assert.throws(()=>matched([...rows,rows[0]],'stock'),/Duplicate/);
});
test('cart conditions keep the same starter and expose different menus without private journeys',async()=>{
  const task=suites.sites.find(t=>t.id==='stock-cart');
  const inspect=[];
  for(const condition of ['baseline','guided','agent-scripts']){
    const model={id:'fixture',connect:async()=>model.id,chat:async(messages,schemas)=>{
      inspect.push({prompt:messages[0].content,names:schemas.map(s=>s.function.name)});
      return {message:{content:'No submission'}};
    }};
    const result=await trial(task,model,{create:async()=>({close(){}}),website:async()=>{throw Error('Missing page')}},{condition});
    assert.equal(result.score,0);
    assert.equal(result.details.checks.length,9);
    assert.deepEqual(result.initial,result.files);
    assert.equal(result.initial['app.js'],'');
    assert.equal(result.prompt.includes('Interaction 6'),false);
  }
  assert.ok(!inspect[0].names.includes('edit_files'));
  assert.ok(inspect[1].names.includes('rename_symbol')&&!inspect[1].names.includes('transform'));
  assert.ok(inspect[2].names.includes('transform')&&inspect[2].names.includes('bash'));
  assert.match(inspect[1].prompt,/one source of truth/);
  assert.doesNotMatch(inspect[2].prompt,/one source of truth/);
});
