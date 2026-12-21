'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const d=require('../src/spud/discovery');
test('server selection is local, canonical and scoped to the supplied user file',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'connection-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const file=path.join(root,'config.json'),url='http://127.0.0.1:18928/v1';
  assert.throws(()=>d.remember('http://other:80/v1','unsafe',file));
  d.remember(url+'/','pear',file);
  const saved=d.read(file);
  assert.equal(saved.id,'pear');
  const urls=await d.candidates({OLLAMA_HOST:'localhost:11489'},saved,async()=>({18928:'llama'}));
  assert.equal(urls.llama18928,url);
  assert.equal(urls.ollamaCustom,'http://127.0.0.1:11489/v1');
  assert.equal(Object.values(urls).filter(x=>x===url).length,1);
});
test('Ollama inventory distinguishes installed models from running ones without inference',async t=>{
  const server=http.createServer((req,res)=>{
    assert.equal(req.method,'GET');
    res.end(JSON.stringify(req.url==='/v1/models'?{data:[{id:'a'},{id:'b'}]}:{models:req.url==='/api/ps'?[{name:'a'}]:[]}));
  }).listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');t.after(()=>server.close());
  const row=await d.inspect('local','http://127.0.0.1:'+server.address().port+'/v1');
  assert.equal(row.kind,'Ollama');assert.deepEqual(row.loaded,['a']);assert.equal(row.count,2);
});
