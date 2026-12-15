'use strict';
// Local transport fixture. No model weights, credentials or paid inference.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {Benchmarks}=require('../src/spud/benchmarks');
async function main(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-bench-fixture-'));
  let turn=0;
  const server=http.createServer(async(req,res)=>{
    for await(const chunk of req){}
    const message=req.method==="POST"&&turn++===0?{tool_calls:[{id:'write',type:'function',function:{name:'write_file',
      arguments:JSON.stringify({path:'game.py',content:'print("oops")'})}}]}:{content:'Task incomplete.'};
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify(req.url==='/v1/models'?{data:[{id:'fixture'}]}:{choices:[{message,finish_reason:'stop'}]}));
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  try{
    const bench=new Benchmarks(root);
    const {id}=bench.start('http://127.0.0.1:'+server.address().port+'/v1',
      {model:'fixture',app:'dating',mode:'guided',seconds:120});
    await bench.done;
    const run=new Benchmarks(root).read(id);
    assert.equal(run.status,'finished',run.stopReason);
    assert.equal(run.provider,'local');
    assert.equal(run.score,0);
    assert.ok(run.events.some(e=>e.kind==='request'&&e.args.path==='game.py'));
    assert.ok(run.events.some(e=>e.content==='print("oops")'));
    console.log('Local benchmark transport, Docker grading and private replay passed');
  }finally{server.close();fs.rmSync(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
