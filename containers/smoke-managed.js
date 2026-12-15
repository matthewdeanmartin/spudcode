'use strict';
const assert=require('node:assert/strict');
const {prepare}=require('./managed');

const cases=[
  ['python','py','print(input())','hi\n','hi'],
  ['javascript','mjs','console.log(2+3)','','5'],
  ['sqlite','sql','SELECT n FROM t ORDER BY n','CREATE TABLE t(n); INSERT INTO t VALUES(1);','[1]'],
  ['lua','lua','print(io.read())','hi\n','hi'],
  ['bash','sh','read -r line; echo "$line"','hi\n','hi'],
  ['powershell','ps1','[Console]::ReadLine()','hi\n','hi'],
];
async function smoke() {
  for (const [name,ext,source,input,expected] of cases) {
    const manifest='version=1\nprofile="'+name+'"\nentry="sample.'+ext+'"\nchecks=["one"]';
    const env=await prepare(manifest);
    const [result]=await env.execute({source,compile:true,inputs:[input]});
    assert.equal(result.status,0,result.stderr);
    assert.equal(result.stdout.trim(),expected);
    console.log(name,JSON.stringify(env.metrics));
  }
}
smoke().catch(e=>{console.error(e);process.exitCode=1;});
