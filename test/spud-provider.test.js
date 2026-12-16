'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {LocalModel}=require('../src/spud/model');

test('discovery distinguishes empty, missing, incompatible and locked servers',async t=>{
  for(const input of ['https://example.org/v1','http://localhost:11434/v1','http://127.0.0.1:1/v1/other'])
    assert.throws(()=>new LocalModel(input),/Expected/);
  let status=200,body={data:[]};
  const server=http.createServer((req,res)=>{
    assert.equal(req.url,'/v1/models');
    assert.equal(req.method,'GET');
    res.writeHead(status).end(JSON.stringify(body));
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  t.after(()=>server.close());
  const model=new LocalModel('http://127.0.0.1:'+server.address().port+'/v1');
  const check=()=>model.models(new AbortController().signal);
  assert.deepEqual(await check(),[]);
  body={data:[{id:'one'},{id:'one'}]};
  assert.deepEqual(await check(),['one']);
  body={data:[null]};
  await assert.rejects(check(),/Incompatible/);
  status=401;
  await assert.rejects(check(),/authorization/);
  await new Promise(ok=>server.close(ok));
  await assert.rejects(check(),/Cannot reach/);
});
