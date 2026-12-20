'use strict';
const assert=require('node:assert/strict');
const {filesFor,get,contractFor}=require('../src/spud/catalog');
const {sandbox,profile}=require('../src/spud/profiles');
const {commands}=require('../src/spud/runtime-diagnostics');
const fixtures={
  'python-cli':['app.py','def price(): return typo\n',/F821/],
  bash:['lib/app.sh','#!/bin/bash\necho $missing\n',/SC2154|SC2086/],
  powershell:['src/Invoke-Task.ps1','function Invoke-Task { $Host = 3 }\n',/PSAvoidAssignment/],
  sinatra:['app.rb','def f\n  return 1\n  puts 2\nend\n',/Lint\/UnreachableCode/],
  sqlite:['queries/report.sql','SELECT missing_column FROM sqlite_master;',/Cannot prepare report/]
};
async function run([id,[file,body,expected]]){
  const t=get(id),project={...filesFor(id),[file]:body};
  const {execute}=await sandbox(profile(t.stack));
  if(id==='sqlite'){
    const r=await contractFor(id).check(project,execute,undefined,'tests');
    assert.equal(r.ok,false);
    assert.match(r.text,expected);
  }else{
    const r=await execute({project,command:commands[id]});
    assert.match(r.stdout,expected,r.stderr||r.error);
  }
  console.log(id,'diagnostic passed');
}
// Pester's cold import can exceed the startup deadline under concurrent load.
async function main(){
  const selected=process.argv.slice(2);
  const jobs=Object.entries(fixtures).filter(([id])=>!selected.length||selected.includes(id));
  for(const job of jobs.filter(([id])=>id==='powershell'))await run(job);
  await Promise.all(jobs.filter(([id])=>id!=='powershell').map(run));
}
main().catch(e=>{console.error(e);process.exitCode=1});

