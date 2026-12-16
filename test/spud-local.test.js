'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reloadable}=require('../scripts/local.cjs');
const {access}=require('../src/spud/browser');

test('local updates wait for requests and model runs, retaining the same session',async()=>{
  let ready=true,release;
  const session={},seen=[];
  let generation=0;
  const live=reloadable(previous=>{
    if(generation)assert.equal(previous.session,session);
    const version=++generation;
    return {idle:()=>ready,snapshot:()=>({session}),async handle(wait){
      if(wait)await new Promise(resolve=>{release=resolve});
      seen.push(version);
    }};
  });
  const first=live.handle(true);
  live.update();
  assert.equal(generation,1);
  ready=false;
  release();await first;
  await live.handle();
  ready=true;
  await live.handle();
  assert.deepEqual(seen,[1,1,2]);
});

test('HTTPS launch requires a one-time ticket and a secure cookie',async()=>{
  const origin='https://spudcode.local',browser=access(origin);
  const headers={origin,authorization:'Bearer '+new URL(browser.issue()).hash.slice(1),'content-type':'application/json'};
  let cookie;
  const post=()=>browser.authorize({url:'/bootstrap',method:'POST',headers},
    {setHeader(key,value){if(key==='Set-Cookie')cookie=value}},code=>code);
  assert.equal(await post(),200);
  assert.match(cookie,/; HttpOnly; SameSite=Strict; Secure$/);
  assert.equal(await post(),403);
});
