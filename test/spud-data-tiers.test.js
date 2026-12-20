'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ids,meter}=require('../bench/office/web/data-tiers');

test('the hosted spreadsheet cohort covers all seven distinct candidates',()=>{
  assert.equal(ids.length,7);
  assert.equal(new Set(ids).size,7);
  for(const size of ['1.7b','3b-','8b-','14b','35b','nano'])
    assert.ok(ids.some(id=>id.includes(size)),size);
});

test('concurrent attempts cannot promise the same remaining credit twice',async()=>{
  const ledger={spent:0,reserved:0,unconfirmed:0,limit:0.10};
  const controller=new AbortController(),{signal}=controller;
  let calls=0,release;
  const response=new Promise(resolve=>{release=resolve});
  const client=meter({trace:[],async chat(){
    calls++;
    await response;
    this.trace.push({cost:0.04});
  }},{reserve:0.07},ledger,signal,()=>{});
  const first=client.chat([],[],signal),second=client.chat([],[],signal);
  assert.equal(calls,1);
  assert.equal(ledger.reserved,0.07);
  release();
  await first;
  await assert.rejects(second,/Insufficient budget/);
  assert.equal(calls,1);
  assert.equal(ledger.reserved,0);
  assert.equal(ledger.spent,0.04);
});

test('a dropped response retains the reserve while an unrouted request releases it',async()=>{
  const signal=new AbortController().signal;
  for(const [record,held] of [[undefined,0.05],[{status:404},0],[{status:200},0.05]]){
    const ledger={spent:0,reserved:0,unconfirmed:0,limit:0.10};
    const client=meter({trace:[],async chat(){
      if(record)this.trace.push(record);
      throw Error('interrupted');
    }},{reserve:0.05},ledger,signal,()=>{});
    await assert.rejects(client.chat([],[],signal),/interrupted/);
    assert.equal(ledger.reserved,0);
    assert.equal(ledger.spent,held);
    assert.equal(ledger.unconfirmed,held);
  }
});
