'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {spawn} = require('node:child_process');
const grader = require('../bench/check-dating');
const {repairPrompt} = require('../bench/repair-dating');

function workerArgs(role) {
  if (!['bot','play'].includes(role)) throw new Error('Unknown worker operation');
  return ['run','--pull','never','--rm','-i','--init','--network','none','--read-only',
    '--user','1000:1000','--cap-drop','ALL','--security-opt','no-new-privileges=true',
    '--pids-limit','96','--memory','1g','--cpus','1','--tmpfs','/tmp:rw,nosuid,nodev,size=128m,mode=1777',
    ...['HTTP_PROXY','HTTPS_PROXY','NO_PROXY','FTP_PROXY','ALL_PROXY']
      .flatMap(key=>['--env',key+'=','--env',key.toLowerCase()+'=']),
    '--env','SMALLCODE_TOOL_ROUTING=direct','--env','SMALLCODE_PROVIDER=openai',
    '--env','SMALLCODE_CONTEXT_WINDOW=16384','--env','SMALLCODE_MODEL_TIMEOUT=2400',
    '--env','SMALLCODE_CONTEXT_BUDGET=48','--env','SMALLCODE_MAX_OUTPUT_TOKENS=8192',
    'smallcode-worker:local',role];
}

function localPort(base) {
  const match = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/v1\/?$/.exec(base);
  if (!match || Number(match[1]) > 65535) throw new Error('Expected http://127.0.0.1:PORT/v1');
  return Number(match[1]);
}

function chatBody(body, model) {
  if (!Array.isArray(body.messages) || body.messages.some(m => !m ||
      (typeof m.content !== 'string' && m.content != null))) throw new Error('Expected text messages');
  const out = {model, messages:body.messages, stream:false, max_tokens:8192};
  if (Number.isInteger(body.max_tokens) && body.max_tokens > 0)
    out.max_tokens = Math.min(body.max_tokens, 8192);
  for (const key of ['tools','tool_choice','temperature','top_p','stop']) {
    if (Object.hasOwn(body,key)) out[key] = body[key];
  }
  return out;
}

function request(port, data, signal) {
  return new Promise((resolve,reject) => {
    const req = http.request({hostname:'127.0.0.1',port,signal,agent:false,
      path:data ? '/v1/chat/completions' : '/v1/models',
      method:data ? 'POST' : 'GET',headers:{'content-type':'application/json'}}, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('error',reject);
      res.on('data',chunk => {
        raw += chunk;
        if (raw.length > 4194304) res.destroy(new Error('Oversized model response'));
      });
      res.on('end',() => {
        try { resolve({status:res.statusCode,body:JSON.parse(raw)}); }
        catch (err) { reject(err); }
      });
    });
    req.on('error',reject);
    req.end(data && JSON.stringify(data));
  });
}

function worker(endpoint,model,role,input,launch=spawn,signal) {
  signal?.throwIfAborted();
  const relay = typeof endpoint === 'function' ? endpoint :
    (body,signal)=>request(endpoint,body,signal);
  return new Promise((resolve,reject) => {
    const proc = launch('docker',workerArgs(role),{windowsHide:true,stdio:['pipe','pipe','ignore']});
    const controller = new AbortController();
    let buffer = '', pending = false, done = false, failed = false, result;
    const timer = setTimeout(() => fail(new Error('Worker deadline')),role === 'bot' ? 830000 : 50000);
    function fail(error) {
      if (failed) return;
      failed = true;
      done = true;
      clearTimeout(timer);
      controller.abort();
      reject(error);
      proc.kill();
    }
    const abort = ()=>fail(new Error('Pass deadline'));
    signal?.addEventListener('abort',abort,{once:true});
    function send(value) { proc.stdin.write(JSON.stringify(value)+'\n'); }
    function receive(message) {
      if (done) throw new Error('Unexpected worker output');
      if (message.type === 'result') {
        done = true;
        result = message.result;
        controller.abort();
        proc.stdin.end();
      } else if (role === 'bot' && message.type === 'chat' && !pending) {
        pending = true;
        relay(chatBody(message.body,model),controller.signal).then(reply => {
          pending = false;
          if (!done) send(reply);
        }).catch(err => { if (!done) fail(err); });
      } else throw new Error('Unexpected request');
    }
    proc.on('error',fail);
    proc.stdout.on('error',fail);
    proc.stdin.on('error',err => { if (!done) fail(err); });
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data',chunk => {
      try {
        buffer += chunk;
        let index;
        while ((index = buffer.indexOf('\n')) !== -1) {
          if (index > 1048576) throw new Error('Oversized message');
          receive(JSON.parse(buffer.slice(0,index)));
          buffer = buffer.slice(index+1);
        }
        if (buffer.length > 1048576) throw new Error('Oversized message');
      } catch (error) { fail(error); }
    });
    proc.on('close',code => {
      signal?.removeEventListener('abort',abort);
      clearTimeout(timer);
      controller.abort();
      if (code === 0 && done && !buffer) resolve(result);
      else reject(new Error('Worker failed ('+code+'). Check Docker and the local worker image.'));
    });
    send({...input,model});
  });
}

async function runPass(invoke, before) {
  const bot = await invoke('bot',before ? {source:before.source,prompt:repairPrompt(before)}
    : {prompt:require('../bench/write-dating').prompt});
  const {source,elapsedMs,timedOut,exitCode,toolCalls,stopReason,events} = bot;
  if (source !== null && (typeof source !== 'string' || Buffer.byteLength(source) > 65536))
    throw new Error('Invalid submission');
  const details = source === null ? {summary:'Missing game.py',checks:[],source}
    : grader.gradeTranscripts(source,await invoke('play',{source,inputs:grader.inputs()}));
  const score = details.checks.filter(c => c.passed).length;
  return {score,elapsedMs,timedOut,exitCode,toolCalls,stopReason,events,details};
}

async function benchmark(invoke,save,{repairEnabled=false}={}) {
  const create = await runPass(invoke);
  save('create',create);
  if (!repairEnabled || create.score === 0) return create;
  const repair = await runPass(invoke,create.details);
  save('repair',repair);
  return repair;
}

async function main() {
  const flags = process.argv.slice(2);
  if (flags.some(arg=>arg !== '--repair')) throw new Error('Usage: node containers/run.js [--repair]');
  const port = localPort(process.env.SMALLCODE_BASE_URL);
  const {status,body} = await request(port,undefined,AbortSignal.timeout(10000));
  if (status !== 200 || body.data?.length !== 1 || typeof body.data[0].id !== 'string' ||
      !body.data[0].id) throw new Error('Expected one local llama.cpp model');
  const model = body.data[0].id;
  const base = path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(base,{recursive:true});
  const dir = fs.mkdtempSync(path.join(base,'isolated-'));
  console.log('Saving reports in',dir);
  const last = await benchmark((role,input)=>worker(port,model,role,input),(phase,value)=>{
    fs.writeFileSync(path.join(dir,phase+'.json'),JSON.stringify({model,...value},null,2),{flag:'wx'});
    console.log(phase,value.score+'/9',value.timedOut ? '(deadline)' : '');
  },{repairEnabled:flags.includes('--repair')});
  process.exitCode = last.score === 9 ? 0 : 1;
}

module.exports = {benchmark,workerArgs,localPort,chatBody,worker,request};
if (require.main === module) main().catch(err=>{console.error(err.message);process.exitCode=2;});

