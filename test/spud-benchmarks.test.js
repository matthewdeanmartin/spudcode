'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Benchmarks}=require('../src/spud/benchmarks');
test('isolated local benchmark history, cancellation and validation',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-runs-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const params={app:'kiosk',mode:'guided',seconds:30,model:'fake'};
  const endpoint='http://127.0.0.1:8123/v1';
  const b=new Benchmarks(dir,async(client,sink,app,{signal})=>{
    sink({kind:'tool'});
    await new Promise(done=>signal.addEventListener('abort',done));
    return {};
  });
  assert.throws(()=>b.start('https://remote.example.com',params));
  assert.throws(()=>b.start(endpoint,{...params,seconds:999}));
  const {id}=b.start(endpoint,params);
  assert.throws(()=>b.start(endpoint,params));
  assert.equal(b.read(id).events.length,1);
  b.cancel();await b.done;
  const next=new Benchmarks(dir);
  assert.equal(next.read(id).status,'cancelled');
  assert.equal(next.list().length,1);
  assert.throws(()=>next.read('../../file'));
});
