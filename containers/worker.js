'use strict';

const http = require('node:http');
const {createInterface} = require('node:readline');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function snapshot(dir) {
  const file = path.join(dir, 'game.py');
  if (!fs.existsSync(file)) return null;
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > 65536) throw new Error('Invalid submission');
    const data = Buffer.alloc(stat.size);
    const length = fs.readSync(fd, data, 0, data.length, 0);
    return data.toString('utf8', 0, length);
  } finally { fs.closeSync(fd); }
}

// A private OpenAI-compatible stub. No network interface is attached to the
// container. Only chat completion bodies cross to the host via standard I/O.
async function agent(input, lines, send) {
  const baseUrl = 'http://127.0.0.1:8080/v1';
  let pending = false;
  const server = http.createServer(async (req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET' && req.url === '/v1/models') {
      return res.end(JSON.stringify({data:[{id:input.model,context_length:16384}]}));
    }
    if (req.url !== '/v1/chat/completions' || req.method !== 'POST' || pending) {
      return res.writeHead(404).end('{}');
    }
    pending = true;
    try {
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 512000) throw new Error('Request too large');
      }
      send({type:'chat', body:JSON.parse(body)});
      const reply = JSON.parse((await lines.next()).value);
      res.writeHead(reply.status).end(JSON.stringify(reply.body));
    } catch {
      res.writeHead(502).end('{}');
    } finally { pending = false; }
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(8080,'127.0.0.1',resolve));
  fs.mkdirSync(process.env.HOME, {recursive:true});
  const {runOne} = require('../bench/harness');
  const task = require('../bench/write-dating');
  let source = null;
  try {
    const result = await runOne({
      id: input.source == null ? task.id : 'repair-second-date', lang: task.lang,
      prompt: input.prompt,
      seed: input.source == null ? undefined : {'game.py': input.source},
      verify: ({dir}) => { source = snapshot(dir); return source !== null; },
    }, {model:input.model, baseUrl, timeout:766,preload:require.resolve('./local-http.cjs')});
    return {source, elapsedMs:result.elapsedMs, timedOut:result.timedOut,
      exitCode:result.exitCode, stopReason:result.stopReason, events:result.events, toolCalls:result.toolCalls, error:result.verifyError};
  } finally { server.close(); }
}

// Only the submitted Python runs here. The expected outputs and scoring
// policy are never copied into this image.
function play(input) {
  const filename = input.filename ?? 'game.py';
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*\.py$/.test(filename)) throw new Error('Invalid Python filename');
  if (input.compile) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'compile-'));
    fs.writeFileSync(path.join(cwd,filename),input.source);
    const check = spawnSync('python3',['-I','-S','-B','-m','py_compile',filename],{
      cwd,encoding:'utf8',timeout:3000,maxBuffer:16384,env:{PATH:'/usr/bin:/bin'},
    });
    if (check.error) throw check.error;
    if (check.status !== 0) return {diagnostic:check.stderr.slice(-600)};
  }
  return input.inputs.map(stdin => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'case-'));
    fs.writeFileSync(path.join(cwd,filename),input.source);
    const args=['-I','-S','-B'];
    if(input.app!==undefined){
      fs.writeFileSync(path.join(cwd,'app.py'),input.app,{flag:'wx'});
      args.push('-c','import sys,runpy; sys.path.insert(0,"."); runpy.run_path("main.py",run_name="__main__")');
    }else args.push(filename);
    const r = spawnSync('python3',args, {
      cwd, input:stdin, encoding:'utf8', timeout:3000, killSignal:'SIGKILL',
      maxBuffer:16384, env:{PATH:'/usr/local/bin:/usr/bin:/bin'},
    });
    return {status:r.status, stdout:r.stdout, stderr:r.stderr, error:r.error && {message:r.error.message}};
  });
}

async function main() {
  if (!fs.existsSync('/.dockerenv')) throw new Error('Container entry point only');
  const lines = createInterface({input:process.stdin})[Symbol.asyncIterator]();
  const send = data => process.stdout.write(JSON.stringify(data)+'\n');
  const input = JSON.parse((await lines.next()).value);
  const result = process.argv[2] === 'bot' ? await agent(input,lines,send) : play(input);
  send({type:'result',result});
  process.stdin.destroy();
}
module.exports = {snapshot};
if (require.main === module) main().catch(error => {console.error(error.message); process.exit(1);});
