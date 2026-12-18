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
  const {origin,post,exchange,response}=await require('./helpers/spud-web-client')(app.url);
  assert.match(response.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
  assert.equal((await exchange()).status,403);
  assert.match(await (await fetch(origin+'/')).text(),/src="\/help\.js"/);
  const help=await fetch(origin+'/help.js');
  assert.equal(help.status,200);
  assert.match(await help.text(),/pages\.help=/);
  const css=await fetch(origin+'/components.css');
  assert.equal(css.status,200);
  const assets=[...(await css.text()).matchAll(/url\((?!""\))([^)]+)\)/g)].map(m=>m[1]);
  assert.equal(new Set(assets).size,10);
  for(const name of assets){
    if(name.endsWith('.svg')){
      const icon=await fetch(origin+name);
      assert.equal(icon.headers.get('content-type'),'image/svg+xml');
      assert.match(await icon.text(),/<svg/);
      continue;
    }
    assert.match(name,/^\/[\w-]+\.woff2$/);
    const font=await fetch(origin+name);
    assert.equal(font.headers.get('content-type'),'font/woff2');
    assert.equal(Buffer.from(await font.arrayBuffer()).toString('ascii',0,4),'wOF2');
  }
  assert.equal((await post('run',{task:'hello'},{cookie:''})).status,403);
  assert.equal((await post('save',{},{origin:'https://example.org'})).status,403);
  assert.equal((await post('state',{},{origin:''})).status,403);
  const blocked=await fetch(origin+'/reconnect',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'});
  assert.equal(blocked.status,403);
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

test('launch links expire and a fresh link cannot be read from the reconnect response',async t=>{
  t.mock.timers.enable({apis:['Date'],now:200000});
  let link;
  const app=await listen({model:{},tools:await toolbox({mode:'workspace'}),mode:'workspace',launch:url=>{link=url}});
  t.after(()=>app.close());
  const {origin,hash}=new URL(app.url);
  const post=(path,headers)=>fetch(origin+path,{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:'{}'});
  t.mock.timers.tick(120001);
  assert.equal((await post('/bootstrap',{authorization:'Bearer '+hash.slice(1)})).status,403);
  const headers={'sec-fetch-site':'same-origin'};
  const response=await post('/reconnect',headers);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{});
  assert.ok(link&&link!==app.url);
  assert.equal((await post('/reconnect',headers)).status,429);
  const client=await require('./helpers/spud-web-client')(link);
  assert.equal((await client.post('state')).status,200);
});
