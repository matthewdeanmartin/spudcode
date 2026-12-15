'use strict';
// Offline control for replaying the same unrelated task on a tagged checkout.
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {execFile}=require('node:child_process');
const launch=require('node:util').promisify(execFile);

async function main() {
  const [mode,root='.']=process.argv.slice(2);
  assert.ok(['guided','steered','dag'].includes(mode));
  const cwd=path.resolve(root);
  const dir=fs.mkdtempSync(path.join(cwd,'.smallcode/benchmarks/control-'));
  const spec=path.join(dir,'reverse.toml');
  const cases=path.join(dir,'reverse.json');
  fs.writeFileSync(spec,'version=1\nprofile="python"\nentry="reverse.py"\nchecks=["basic"]\n');
  fs.writeFileSync(cases,JSON.stringify({filename:'reverse.py',
    specification:'Reverse the order of characters on one input line.',
    examples:[{input:'abcd\n',expected:'dcba'}],hidden:[{input:'hidden456\n',expected:'654neddih'}]}));
  const requests=[];
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/v1/models') return res.end(JSON.stringify({data:[{id:'control'}]}));
    let raw='';
    for await(const chunk of req) raw+=chunk;
    requests.push(raw);
    const content=requests.length===1?'print(input())':'print(input()[::-1])';
    res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}]}));
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  try {
    const {stdout}=await launch(process.execPath,['containers/single-file.js',mode,
      '--managed',spec,'--task',cases,'--local'],{cwd,env:{...process.env,
        NODE_PATH:path.resolve(__dirname,'../node_modules'),
        SMALLCODE_BASE_URL:'http://127.0.0.1:'+server.address().port+'/v1'}});
    const report=JSON.parse(fs.readFileSync(path.join(stdout.split(/\r?\n/)[0],'local.json')));
    assert.equal(requests.length,2);
    assert.doesNotMatch(requests.join(''),/hidden456|654neddih|game\.py|flowers/);
    assert.equal(report.selected,1);
    assert.deepEqual(report.attempts.map(a=>a.grade.score),[0,1]);
    console.log(mode,'control passed');
  } finally {server.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
