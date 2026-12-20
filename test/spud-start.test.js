'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {once,EventEmitter}=require('node:events');
const {start,command,probe,services,localProcess}=require('../src/spud/start');
const client=require('./helpers/spud-web-client');
const {plan}=require('../scripts/web-deps.cjs');
const {Router}=require('../src/spud/router');
function scratch(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-start-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
test('lean install notices missing and stale dependencies, full mode includes optional features',t=>{
  const dir=scratch(t);
  const pkg=require('../package.json'),lock=require('../package-lock.json');
  const write=(name,data)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(data));
  write('package.json',pkg);write('package-lock.json',lock);
  const lean=plan(dir,false);
  assert.ok(lean.missing.includes('node_modules/parse5'));
  assert.ok(!lean.missing.includes('node_modules/just-bash'));
  const packages={};
  for(const key of lean.missing){
    fs.mkdirSync(path.join(dir,key),{recursive:true});
    packages[key]={...lock.packages[key]};
    write(key+'/package.json',{version:packages[key].version});
  }
  write('node_modules/.package-lock.json',{packages});
  assert.deepEqual(plan(dir,false).missing,[]);
  assert.ok(plan(dir,true).missing.includes('node_modules/just-bash'));
  packages['node_modules/parse5'].integrity='old';
  write('node_modules/.package-lock.json',{packages});
  assert.deepEqual(plan(dir,false).missing,['node_modules/parse5']);
});
test('startup probes model catalogs without inference and uses the single running endpoint',async t=>{
  const requests=[];
  const server=http.createServer((req,res)=>{
    requests.push([req.method,req.url]);res.end(JSON.stringify({data:[{id:'local-test'}]}));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const endpoint='http://127.0.0.1:'+server.address().port+'/v1';
  assert.deepEqual(await probe(endpoint),['local-test']);
  for(const id of ['ollama','llama','local']){
    const app=await start({endpoints:{[id]:endpoint},open:async opts=>opts});
    assert.equal(app.model.endpoint,endpoint);
    assert.equal(app.model.id,'local-test');
  }
  assert.ok(requests.every(([verb,url])=>verb==='GET'&&url==='/v1/models'));
  assert.deepEqual(services({SPUD_ENDPOINT:'http://127.0.0.1:11434/v1'}),{
    ollama:'http://127.0.0.1:11434/v1',llama:'http://127.0.0.1:8080/v1'
  });
});
test('launch commands use loopback, one local GGUF argument and no shell',t=>{
  const file=path.join(scratch(t),'two words.gguf');
  fs.writeFileSync(file,'fixture');
  assert.deepEqual(command('llama',file),['llama-server','--model',file,'--host','127.0.0.1','--port','8080','--jinja']);
  const binary=path.join(path.dirname(file),'custom llama-server');
  fs.writeFileSync(binary,'fixture');
  assert.deepEqual(command('llama',file,binary),[binary,...command('llama',file).slice(1)]);
  for(const bad of ['relative',path.dirname(file),binary+'-missing'])
    assert.throws(()=>command('llama',file,bad),/SPUD_LLAMA_SERVER/);
  assert.throws(()=>command('llama','relative.gguf'),/full local/);
  assert.throws(()=>command('shell'),/Choose/);
  const state=localProcess('ollama',null,(name,args,options)=>{
    assert.equal(name,'ollama');assert.deepEqual(args,['serve']);assert.ok(!options.shell);
    assert.equal(options.env.OLLAMA_HOST,'127.0.0.1:11434');
    assert.equal(options.env.OPENROUTER_API_KEY,undefined);
    return new EventEmitter();
  });
  state.child.emit('error',{code:'ENOENT'});
  assert.match(state.error,/PATH/);
});
async function setup(t,overrides={}){
  const opened=[];
  const server=await start({scan:async()=>null,routerFactory:()=>new Router({}),
    endpoints:services({}),run:()=>{throw Error('Unexpected process')},
    open:async options=>{
      opened.push(options.model);
      return {url:'http://example.invalid/',issue:()=>'',close(){}};
    },...overrides});
  t.after(()=>server.close());
  const {post,origin}=await client(server.url);
  return {opened,post,origin,server};
}
test('no local models offers explicit startup and only stops a server started here',async t=>{
  let starts=0,stops=0;
  const {opened,post,server,origin}=await setup(t,{
    scan:async endpoint=>starts&&endpoint.includes('11434')?['model']:null,
    run:provider=>{starts++;assert.equal(provider,'ollama');return {child:{exitCode:null,kill:()=>stops++}}}
  });
  assert.equal((await fetch(origin+'/open',{method:'POST'})).status,403);
  assert.equal((await post('status')).status,200);
  assert.equal((await post('open',{provider:'unknown',start:true})).status,400);
  assert.equal((await post('open',{provider:'ollama'})).status,400);
  assert.equal(starts,0);
  assert.equal((await post('open',{provider:'ollama',start:true})).status,200);
  assert.equal(starts,1);assert.equal(opened[0].id,'model');
  server.close();assert.equal(stops,1);
});
test('multiple servers wait for selection and a running service is reused',async t=>{
  const {post,opened}=await setup(t,{scan:async endpoint=>endpoint.includes('18800')?null:['first','second']});
  assert.equal(opened.length,0);
  assert.equal((await post('open',{provider:'llama',start:true})).status,200);
  assert.equal(opened[0].endpoint,'http://127.0.0.1:8080/v1');
  assert.equal(opened[0].id,undefined);
});
test('empty Ollama catalog never starts another server, and choose later still opens',async t=>{
  const {post,opened}=await setup(t,{scan:async()=>[]});
  assert.match((await (await post('open',{provider:'ollama',start:true})).json()).error,/no models/);
  assert.equal((await post('open',{provider:'later'})).status,200);
  assert.equal(opened[0].id,undefined);
});
test('OpenRouter is explicit and missing credentials are recoverable without disclosing them',async t=>{
  let key;
  const {post,opened}=await setup(t,{routerFactory:()=>new Router({key},()=>assert.fail('No network during setup'))});
  assert.match((await (await post('open',{provider:'openrouter'})).json()).error,/OPENROUTER_API_KEY/);
  key='fictional-secret';
  assert.doesNotMatch(await (await post('status')).text(),/fictional-secret/);
  assert.equal((await post('open',{provider:'openrouter'})).status,200);
  assert.equal(opened[0].provider,'openrouter');assert.equal(opened[0].id,undefined);
});
