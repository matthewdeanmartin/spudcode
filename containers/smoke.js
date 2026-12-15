'use strict';
// Optional integration check. Uses the local Docker image and a fake model.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {workerArgs,worker,benchmark} = require('./run');

async function smoke() {
  const args = workerArgs('bot');
  args.pop();
  const image = args.pop();
  const probe = `
    const fs = require('fs'), assert = require('assert/strict');
    assert.equal(process.getuid(),1000);
    assert.deepEqual(Object.keys(require('os').networkInterfaces()),['lo']);
    assert(!fs.existsSync('/var/run/docker.sock'));
    assert(!Object.keys(process.env).some(k=>/API_KEY|OPENROUTER|SECRET|TOKEN$/.test(k)));
    const status=fs.readFileSync('/proc/self/status','utf8');
    assert.match(status,/CapEff:\\s+0+\\n/);
    assert.match(status,/NoNewPrivs:\\s+1/);
    assert.throws(()=>fs.writeFileSync('/opt/smallcode/.scratch','x'),{code:'EROFS'});
    fs.writeFileSync('/tmp/.scratch','x');
    console.log('Isolation checks passed');
  `;
  execFileSync('docker',[...args,'--entrypoint','node',image,'-e',probe],
    {stdio:'inherit',timeout:30000,windowsHide:true});
  let writes = 0, requests = 0;
  const source = 'print("0.000\\n2.197\\n4.394\\nBEST 4.394")\n';
  async function fake(body) {
    if (++requests > 12) throw new Error('Unexpected model loop');
    let msg = {role:'assistant',content:body.max_tokens === 64 ? 'clear' : 'Done.'};
    if (body.tools && ++writes === 2) {
      return {status:200,body:{choices:[{message:{role:'assistant',content:'unfinished'},finish_reason:'length'}]}};
    }
    if (body.tools && writes === 3) {
      assert.ok(body.messages.some(m=>m.content?.includes('saved draft is intact')));
      msg = {role:'assistant',content:null,tool_calls:[{type:'function',id:'fixture2',
        function:{name:'patch',arguments:JSON.stringify({path:'game.py',old_str:'print(',new_str:'# fixed\nprint('})}}]};
    }
    if (body.tools && writes === 1) {
      msg = {role:'assistant',content:null,tool_calls:[{type:'function',id:'fixture1',
        function:{name:'write_file',arguments:JSON.stringify({path:'game.py',content:source})}}]};
    }
    return {status:200,body:{choices:[{message:msg,finish_reason:msg.tool_calls?'tool_calls':'stop'}]}};
  }
  const result = await benchmark((role,input)=>worker(fake,'fixture',role,input),()=>{});
  assert.equal(result.exitCode,0);
  assert.ok(result.events.some(e=>e.type==='truncated' && e.hasDraft));
  assert.equal(result.details.source,'# fixed\n'+source);
  assert.equal(result.score,1);
  assert.equal(result.toolCalls,2);
  assert.ok(result.events.some(e=>e.type==='tool' && e.name==='write_file' && e.status==='changed'));
  console.log('Recovered from truncation and verified all nine transcripts. Requests',requests);

  // Alternate the failing check with a read, as a model can do when it
  // revisits its draft. The consecutive-call guard cannot catch this.
  let turn = 0;
  async function stalled(body) {
    if (!body.tools) return {status:200,body:{choices:[{message:{role:'assistant',content:'clear'},finish_reason:'stop'}]}};
    assert.ok(++turn <= 6,'missed stall');
    const [name,args] = turn === 1 ? ['write_file',{path:'game.py',content:source}]
      : turn % 2 ? ['read_file',{path:'game.py'}] : ['bash',{command:'python3 -c "import sys; sys.exit(1)"'}];
    const message = {role:'assistant',content:null,tool_calls:[{type:'function',id:'call'+turn,
      function:{name,arguments:JSON.stringify(args)}}]};
    return {status:200,body:{choices:[{message,finish_reason:'tool_calls'}]}};
  }
  const stopped = await worker(stalled,'fixture','bot',{prompt:require('../bench/write-dating').prompt});
  assert.equal(stopped.stopReason,'repeated_failed_check');
  assert.equal(stopped.source,source);
  assert.equal(stopped.toolCalls,6);
  assert.notEqual(stopped.exitCode,0);
  console.log('Repeated failed checks stopped after six tools with the draft preserved.');
}
smoke().catch(err=>{console.error(err);process.exitCode=1;});
