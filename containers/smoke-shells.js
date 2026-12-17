'use strict';
const assert=require('node:assert/strict');
const {definitions}=require('../bench/shells');
const {run}=require('../bench/spud');
const samples={
  bash:"awk -F '\\t' '$2==\"paid\" {a[$1]+=$3} END {for(k in a) print k \"=\" a[k]}' ledger.tsv | LC_ALL=C sort -t= -k1,1",
  powershell:"$t=@{}; Import-Csv ./ledger.tsv -Delimiter ([char]9) | Where-Object state -eq paid | ForEach-Object { $t[$_.team]+=[int]$_.cents }; $t.Keys | Sort-Object | ForEach-Object { \"$_=$($t[$_])\" }",
  python_c:"d={}\nfor line in open('ledger.tsv'):\n p=line.split()\n if p and p[1]=='paid':d[p[0]]=d.get(p[0],0)+int(p[2])\nfor k in sorted(d):print(k+'='+str(d[k]))",
  node_e:"const d=new Map; for(const line of require('fs').readFileSync('ledger.tsv','utf8').split('\\n')){const [k,s,v]=line.split('\\t'); if(s==='paid')d.set(k,(d.get(k)||0)+Number(v))}for(const k of [...d.keys()].sort())console.log(k+'='+d.get(k))"
};
async function check(app){
  const [engine]=definitions[app];
  let i=0;
  const model={id:'fixture',connect:async()=>'fixture',async chat(messages,schemas){
    assert.deepEqual(schemas.map(t=>t.function.name).sort(),[engine,'list_files','read_file','submit'].sort());
    if(i++)return {message:{content:'Done'}};
    return {message:{tool_calls:[{id:'1',type:'function',function:{name:'submit',arguments:JSON.stringify({command:samples[engine]})}}]}};
  }};
  const r=await run(model,undefined,app,{record:true});
  assert.equal(r.events.filter(e=>e.kind==='execution').length,2);
  assert.equal(r.rubric,'shell-v2');
  assert.equal(Object.values(r.files)[0],samples[engine]);
  assert.ok(r.events.some(e=>e.kind==='tool'&&e.ok),JSON.stringify(r.events.filter(e=>e.kind==='tool')));
  assert.equal(r.score,9,JSON.stringify(r.details.checks.filter(c=>!c.passed)));
  console.log(app,r.score+'/9',r.wallMs+'ms');
}
async function commands(){
  const t=await require('../src/spud/tools').toolbox({mode:'sandbox',stack:'python',starter:true,shell:'all'});
  assert.match(t.brief,/Linux Docker.*\/tmp\/project/);
  const r=await t.execute('bash',{command:'pwd && python -V && touch ephemeral'});
  assert.match(r.text,/\/tmp\/project\nPython 3/);
  assert.ok((await t.execute('bash',{command:'test ! -e ephemeral'})).ok);
  assert.equal((await t.execute('bash',{command:'run_tests'})).routed,'run_tests');
  assert.ok((await t.execute('powershell',{command:'[Environment]::CurrentDirectory'})).text.includes('/tmp/project'));
  assert.ok(!(await t.execute('powershell',{command:'Get-Content ./absent-record'})).ok);
  t.setShell('node_e');
  assert.ok(!t.schemas.some(s=>s.function.name==='bash'));
  await assert.rejects(t.execute('bash',{command:'pwd'}),/unavailable/);
  assert.ok((await t.execute('node_e',{command:'console.log(require("fs").readFileSync(0,"utf8"))',stdin:'abc'})).text.includes('abc'));
  t.setShell('bash,python_c');
  const events=[];
  const model={id:'fixture',connect:async()=>'fixture',async chat(messages){
    if(messages.at(-1).role==='tool'){
      assert.match(messages.at(-1).content,/raw Python/);
      return {message:{content:'No results'}};
    }
    return {message:{tool_calls:[{id:'x',type:'function',function:{name:'python_c',arguments:'{"command":"echo hello"}'}}]}};
  }};
  const session=new (require('../src/spud/session').Session)({model,tools:t,inspect:true,strategy:'investigate',sink:e=>events.push(e)});
  const outcome=await session.run('Inspect the files.');
  assert.equal(outcome.reason,'answered');
  assert.ok(events.some(e=>e.kind==='request'&&e.args.command==='echo hello'));
  assert.ok(events.some(e=>e.kind==='recommendation'&&e.text.includes('raw Python')));
  const missed=await t.execute('bash',{command:'grep -n never_here service.py'});
  assert.equal(missed.exit,1);
  assert.equal(missed.ok,true);
  assert.equal(missed.issue,'no_match');
  const usage=await t.execute('bash',{command:'grep -n never_here .'});
  assert.equal(usage.ok,false);
  assert.equal(usage.exit,2);
  assert.deepEqual(t.commandTools,['bash','python_c']);
  await assert.rejects(t.execute('powershell',{command:'pwd'}),/unavailable/);
  t.setShell('tools');
  assert.ok(!t.schemas.some(s=>['bash','powershell','run','node_e','python_c'].includes(s.function.name)));
  await assert.rejects(t.execute('bash',{command:'pwd'}),/unavailable/);
  await assert.rejects(t.execute('run',{path:'service.py'}),/unavailable/);
  assert.ok((await t.execute('run_tests',{})).ok);
  t.setShell('bash');
  t.worker.execute=async()=>{throw Error('Unexpected worker launch')};
  assert.equal((await t.execute('bash',{command:'pwd && npm install jest'})).issue,'preflight');
  console.log('Command selection, aliases, preflight, PowerShell and disposable files passed.');
}
async function submission(){
  const attempt=async calls=>{
    let i=0;
    return run({id:'fixture',connect:async()=>'fixture',async chat(){
      if(i>=calls.length)return {message:{content:'Done'}};
      const [name,command]=calls[i++];
      return {message:{tool_calls:[{id:String(i),type:'function',function:{name,arguments:JSON.stringify({command})}}]}};
    }},undefined,'shell-bash',{record:true});
  };
  const trial=await attempt([['bash',samples.bash]]);
  assert.equal(trial.score,null);
  assert.deepEqual(trial.files,{});
  assert.equal(trial.stopReason,'missing');
  assert.match(trial.events.find(e=>e.kind==='tool').text,/Trial only.*submit/);
  const r=await attempt([['submit','echo wrong'],['submit',samples.bash],['bash','echo scratch']]);
  assert.equal(r.files['solution.sh'],samples.bash);
  assert.equal(r.score,9);
  assert.equal(r.stopReason,'answered');
}
async function main(){
  await commands();
  await submission();
  for(const app of Object.keys(definitions))await check(app);
}
main().catch(e=>{console.error(e);process.exitCode=1});
