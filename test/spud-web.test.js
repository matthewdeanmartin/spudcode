'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');

test('web refuses foreign controls, uses the same tools and supports cancellation',async t=>{
  let count=0;
  const model={id:'local',connect:async()=>'local',models:async()=>['local'],
    chat:async(_,__,signal)=>{
      if(++count===1)return {message:{tool_calls:[{id:'test',type:'function',function:{name:'write_file',
        arguments:JSON.stringify({path:'app.js',content:'hello'})}}]}};
      return new Promise((_,fail)=>signal.addEventListener('abort',()=>fail(Error())));
    }};
  const tools=await toolbox({mode:'workspace'});
  const app=await listen({model,tools,mode:'workspace'});
  t.after(()=>app.close());
  const {origin,hash}=new URL(app.url);
  const exchange=()=>fetch(origin+'/bootstrap',{method:'POST',headers:{origin,authorization:'Bearer '+hash.slice(1),'content-type':'application/json'},body:'{}'});
  const response=await exchange();
  const {prefix}=await response.json();
  const cookie=response.headers.get('set-cookie').split(';')[0];
  assert.match(response.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
  assert.equal((await exchange()).status,403);
  const css=await fetch(origin+'/components.css');
  assert.equal(css.status,200);
  const assets=[...(await css.text()).matchAll(/url\(([^)]+)\)/g)].map(m=>m[1]);
  assert.equal(assets.length,3);
  for(const name of assets){
    assert.match(name,/^\/[\w-]+\.woff2$/);
    const font=await fetch(origin+name);
    assert.equal(font.headers.get('content-type'),'font/woff2');
    assert.equal(Buffer.from(await font.arrayBuffer()).toString('ascii',0,4),'wOF2');
  }
  function post(path,input={},headers={}){
    return fetch(origin+prefix+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json',...headers},body:JSON.stringify(input)});
  }
  assert.equal((await post('run',{task:'hello'},{cookie:''})).status,403);
  assert.equal((await post('save',{},{origin:'https://example.org'})).status,403);
  assert.equal((await fetch(origin+'/package.json')).status,403);
  assert.equal((await post('run',{task:'start'})).status,202);
  assert.equal((await post('run',{task:'duplicate'})).status,409);
  assert.equal((await (await post('read',{path:'app.js'})).json()).content,'hello');
  assert.equal((await post('read',{path:'../LICENSE'})).status,400);
  await post('cancel');
  const state=await (await post('state')).json();
  assert.equal(state.busy,false);
  assert.equal(state.events.at(-1).reason,'cancelled');
  assert.deepEqual(state.files,['app.js']);
  assert.ok(!state.available.includes('bash'));
});
