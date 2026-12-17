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
    assert.deepEqual(schemas.map(t=>t.function.name).sort(),[engine,'list_files','read_file'].sort());
    if(i++)return {message:{content:'Done'}};
    return {message:{tool_calls:[{id:'1',type:'function',function:{name:engine,arguments:JSON.stringify({command:samples[engine]})}}]}};
  }};
  const r=await run(model,undefined,app,{record:true});
  assert.equal(r.events.filter(e=>e.kind==='execution').length,1);
  assert.ok(r.events.some(e=>e.kind==='tool'&&e.ok),JSON.stringify(r.events.filter(e=>e.kind==='tool')));
  assert.equal(r.score,9,JSON.stringify(r.details.checks.filter(c=>!c.passed)));
  console.log(app,r.score+'/9',r.wallMs+'ms');
}
Promise.all(Object.keys(definitions).map(check)).catch(e=>{console.error(e);process.exitCode=1});
