'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {setTimeout:wait}=require('node:timers/promises');
const {Jobs}=require('../src/spud/jobs');
const {Library}=require('../src/spud/library');
const {LocalModel}=require('../src/spud/model');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
async function until(fn){
  for(let i=0;i<200;i++){
    const value=fn();
    if(value)return value;
    await wait(50);
  }
  throw Error('Timed out waiting for background job');
}
test('detached worker survives web shutdown, checkpoints files and honors cancellation after reopening',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-jobs-')),library=new Library(root),jobs=new Jobs(library);
  let count=0,release;
  const server=require('node:http').createServer(async(req,res)=>{
    if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'fixture'}]}));
    for await(const chunk of req)void chunk;
    const n=++count;
    if(n===1)await new Promise(resolve=>{release=resolve});
    if(n>2)return;
    const message=n===1?{tool_calls:[{id:'a',function:{name:'write_file',arguments:JSON.stringify({path:'main.py',content:'fixture'})}}]}:{content:'Done'};
    res.end(JSON.stringify({choices:[{message}]}));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const model=new LocalModel('http://127.0.0.1:'+server.address().port+'/v1','fixture');
  const name='Spud worker';
  async function open(prior){
    const app=await listen({name,library,prior,model,mode:'workspace',tools:await toolbox({mode:'workspace'})});
    t.after(()=>app.close());
    return {...app,...await require('./helpers/spud-web-client')(app.url)};
  }
  t.after(()=>{server.closeAllConnections();server.close();fs.rmSync(root,{recursive:true,force:true})});
  const first=await open();
  const start={task:'Write a file',name,active:1};
  const job=await (await first.post('background',start)).json();
  assert.ok(job.id,job.error);
  first.close();
  await until(()=>release);
  const other=await open(library.read(name));
  assert.equal((await other.post('run',start)).status,409);
  assert.equal((await other.post('background',start)).status,409);
  assert.equal((await (await other.post('jobs')).json()).items[0].status,'running');
  release();
  await until(()=>jobs.get(job.id).finished);
  assert.equal(jobs.get(job.id).reason,'answered',JSON.stringify(jobs.get(job.id)));
  assert.equal(library.read(name).files['main.py'],'fixture');
  assert.equal((await (await other.post('job-session',{id:job.id})).json()).events.at(-1).reason,'answered');
  assert.equal((await other.post('switch',{name,open:true})).status,200);
  const next=await (await other.post('background',start)).json();
  await until(()=>count>2);
  await other.post('stop-job',{id:next.id});
  await until(()=>jobs.get(next.id).finished);
  assert.equal(jobs.get(next.id).status,'cancelled');
  assert.equal(jobs.active(name),undefined);
  assert.ok(!JSON.stringify(jobs.list()).includes(start.task));
});

test('CLI launcher can exit before the job gets a response',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-launch-'));
  const server=require('node:http').createServer((req,res)=>{
    if(req.method==='GET')return res.end(JSON.stringify({data:[{id:'fixture'}]}));
    res.end(JSON.stringify({choices:[{message:{content:'after exit'}}]}));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();fs.rmSync(root,{recursive:true,force:true})});
  // The synchronous launcher blocks this fixture server. Only an independent
  // child that survives the CLI exit can get the reply.
  const output=require('node:child_process').execFileSync(process.execPath,['bin/spud.js','--background','--mode','workspace',
    '--endpoint','http://127.0.0.1:'+server.address().port+'/v1','--name','Trial','--task','hello'],
    {env:{...process.env,USERPROFILE:root,HOME:root},encoding:'utf8',timeout:12000,windowsHide:true});
  assert.match(output,/Started Trial/);
  const library=new Library(path.join(root,'.spudcode','projects')),jobs=new Jobs(library);
  await until(()=>jobs.list()[0]?.finished);
  assert.equal(jobs.list()[0].status,'finished');
  assert.equal(library.read('Trial').threads.items[0].events.at(-2).text,'after exit');
});

test('a worker exit between polling and liveness check preserves the committed outcome',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-exit-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const jobs=new Jobs(new Library(root)),id=require('node:crypto').randomUUID();
  fs.mkdirSync(jobs.root);
  const job={id,name:'Race',pid:999999,status:'running'};
  fs.writeFileSync(jobs.file(id),JSON.stringify(job));
  t.mock.method(process,'kill',()=>{
    fs.writeFileSync(jobs.file(id),JSON.stringify({...job,status:'finished',reason:'answered'}));
    throw Object.assign(Error('exited'),{code:'ESRCH'});
  });
  assert.equal(jobs.get(id).reason,'answered');
  assert.equal(jobs.get(id).status,'finished');
});

test('a transient sharing violation does not lose an atomic job update',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-busy-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const jobs=new Jobs(new Library(root)),id=require('node:crypto').randomUUID();
  fs.mkdirSync(jobs.root);
  fs.writeFileSync(jobs.file(id),JSON.stringify({id,name:'Busy',status:'starting',started:0}));
  const rename=fs.renameSync;
  let tried=0;
  t.mock.method(fs,'renameSync',(a,b)=>{
    if(b===jobs.file(id)&&!tried++)throw Object.assign(Error('busy'),{code:'EBUSY'});
    return rename(a,b);
  });
  assert.equal(jobs.get(id).status,'interrupted');
  assert.equal(tried,2);
  assert.equal(fs.readdirSync(jobs.root).length,1);
});
