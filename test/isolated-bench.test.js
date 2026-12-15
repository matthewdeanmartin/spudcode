'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {benchmark,workerArgs,localPort,chatBody,worker} = require('../containers/run');
const {snapshot} = require('../containers/worker');
const grader = require('../bench/check-dating');

test('OpenRouter pins the comparison model and retains drafts on upstream errors', async t => {
  const {makeRelay} = require('../containers/openrouter');
  const trace = [];
  const relay = makeRelay('model','provider','test-only',trace);
  const original = global.fetch;
  t.after(()=>{global.fetch = original;});
  let calls = 0;
  global.fetch = async (url,options)=>{
    calls++;
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(options.redirect,'error');
    assert.equal(options.headers.Authorization,'Bearer test-only');
    const body = JSON.parse(options.body);
    assert.equal(body.model,'model');
    assert.deepEqual(body.provider,{only:['provider'],allow_fallbacks:false});
    return new Response('{"error":{"code":400,"message":"private detail"}}',{status:400});
  };
  const reply = await relay({model:'other',provider:{},messages:[]});
  assert.equal(reply.status,400);
  assert.equal(trace[0].error,400);
  assert.doesNotMatch(JSON.stringify([reply,trace]),/test-only|private detail/);
  trace.length = 24;
  assert.equal((await relay({})).status,429);
  assert.equal(calls,1);
});

test('host grades transcripts, sends only own draft for repair and skips zero', async () => {
  const oracle = grader.gradeTranscripts('',grader.inputs().map(()=>({status:1})));
  for (const score of [0,1,9]) {
    const calls = [], saved = [];
    const result = await benchmark(async (role,input) => {
      calls.push(role);
      if (role === 'bot') {
        if (calls.length === 1) assert.equal(input.source,undefined);
        else assert.equal(input.source,'my draft');
        return {source:calls.length === 1 ? 'my draft' : 'my second pass',score:9};
      }
      assert.deepEqual(input.inputs,grader.inputs());
      assert.equal(input.expected,undefined);
      return oracle.checks.map((c,i)=>({status:0,stdout:i < score ? c.expected : '',passed:true}));
    }, phase => saved.push(phase), {repairEnabled:true});
    assert.equal(result.score,score);
    assert.deepEqual(calls,score ? ['bot','play','bot','play'] : ['bot','play']);
    assert.deepEqual(saved,score ? ['create','repair'] : ['create']);
  }
});

test('default is one creation pass even on a passing submission', async () => {
  const oracle = grader.gradeTranscripts('',grader.inputs().map(()=>({status:1})));
  const phases = [];
  const result = await benchmark(role=>role === 'bot' ? {source:'draft'}
    : oracle.checks.map(c=>({status:0,stdout:c.expected})), phase=>phases.push(phase));
  assert.equal(result.score,9);
  assert.deepEqual(phases,['create']);
});

test('missing and oversized submissions never reach execution', async () => {
  let count = 0;
  const result = await benchmark(() => { count++; return {source:null}; }, () => {});
  assert.equal(count,1);
  assert.equal(result.score,0);
  await assert.rejects(benchmark(()=>({source:'x'.repeat(65537)}),()=>{}),/Invalid/);
  assert.throws(()=>grader.gradeTranscripts('',[]),/Missing/);
});

test('snapshot only reads a small regular game.py', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'snapshot-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file = path.join(dir,'game.py');
  assert.equal(snapshot(dir),null);
  fs.writeFileSync(file,'hello');
  assert.equal(snapshot(dir),'hello');
  fs.writeFileSync(file,'x'.repeat(65537));
  assert.throws(()=>snapshot(dir));
});

test('workers have no host mounts, devices, secrets or networking', () => {
  for (const role of ['bot','play']) {
    const args = workerArgs(role);
    assert.ok(args.includes('--read-only'));
    for (const [key,value] of Object.entries({'--network':'none','--user':'1000:1000',
      '--cap-drop':'ALL','--security-opt':'no-new-privileges=true','--pull':'never'})) {
      assert.equal(args[args.indexOf(key)+1],value);
    }
    assert.doesNotMatch(args.join(' '),/--(mount|volume|privileged|device|env-file)| -v |API_KEY/);
  }
  assert.throws(()=>workerArgs('model'));
});

test('relay fixes host, endpoint, model, text input and token ceiling', () => {
  assert.equal(localPort('http://127.0.0.1:18801/v1'),18801);
  for (const url of ['https://example.com/v1','http://127.0.0.1:1@evil/v1',
    'http://127.0.0.1:99999/v1','http://127.0.0.1:8080/v1/../admin']) assert.throws(()=>localPort(url));
  assert.deepEqual(chatBody({model:'other',messages:[],max_tokens:99999,path:'/admin',stream:true},'mine'),
    {model:'mine',messages:[],max_tokens:8192,stream:false});
  assert.throws(()=>chatBody({messages:[{content:[]}]},'mine'));
});

function simulatedWorker(onInput) {
  const {PassThrough} = require('node:stream');
  const {EventEmitter} = require('node:events');
  const child = new EventEmitter();
  child.stdin = new PassThrough();
  child.stdout = new PassThrough();
  child.kill = () => child.emit('close',1);
  child.stdin.on('data',chunk=>queueMicrotask(()=>onInput(JSON.parse(chunk),child)));
  child.stdin.on('end',()=>child.emit('close',0));
  return child;
}

test('pipe protocol forwards chat to a loopback fixture and returns only the final result', async t => {
  let calls = 0;
  const server = require('node:http').createServer(async (req,res)=>{
    calls++;
    assert.equal(req.url,'/v1/chat/completions');
    assert.equal(req.method,'POST');
    assert.equal(req.headers.authorization,undefined);
    let body = '';
    for await (const chunk of req) body += chunk;
    assert.equal(JSON.parse(body).model,'fixture');
    res.end('{"reply":"ok"}');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const result = await worker(server.address().port,'fixture','bot',{prompt:'test'},()=>
    simulatedWorker((input,child)=>{
      if (input.prompt) {
        assert.equal(input.model,'fixture');
        child.stdout.write('{"type":"chat",');
        child.stdout.write(' "body":{"messages":[],"model":"ignored"}}\n');
      } else {
        assert.deepEqual(input,{status:200,body:{reply:'ok'}});
        child.stdout.write('{"type":"result","result":{"source":"text"}}\n');
      }
    }));
  assert.deepEqual(result,{source:'text'});
  assert.equal(calls,1);
});

test('execution worker cannot request inference or emit oversized frames', async ()=>{
  for (const line of ['{"type":"chat","body":{"messages":[]}}\n','x'.repeat(1048577)]) {
    await assert.rejects(worker(1,'fixture','play',{},()=>
      simulatedWorker((_,child)=>child.stdout.write(line))),/Unexpected request|Oversized/);
  }
});
test('ten-model cohort retains four scorers and selects each new model once',()=>{
  const {selectTargets} = require('../containers/openrouter');
  const original = selectTargets([]);
  const ten = selectTargets(['--ten']);
  assert.equal(original.length,5);
  assert.equal(ten.length,10);
  assert.equal(new Set(ten.map(([id])=>id)).size,10);
  assert.deepEqual(ten.slice(0,4),original.slice(1));
  assert.deepEqual(selectTargets([ten[5][0],ten[5][0]]),[ten[5]]);
  assert.throws(()=>selectTargets(['--ten','unknown']));
});
test('clean provider stop without a game is distinct from submitted code scoring zero',()=>{
  const {sessionError} = require('../containers/openrouter');
  const trace = [{toolsOffered:8,finish:'stop'}];
  for (const source of [null,'','  ']) {
    assert.match(sessionError(trace,{exitCode:0,details:{source}}),/No submission/);
  }
  assert.equal(sessionError(trace,{exitCode:0,score:0,details:{source:'pass'}}),undefined);
});
