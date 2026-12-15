'use strict';
// Re-evaluate already saved messages. No inference and no provider keys.
const {singleFile}=require('../src/governor/single_file');
const {task,grade}=require('../bench/second-date-contract');
const {prepare}=require('./managed');
const fs=require('node:fs');
async function main(){
  const records=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const env=await prepare(fs.readFileSync('bench/second-date.toml','utf8'));
  for (const r of records.filter(r=>r.reason==='invalid_fences')) {
    let turn=0;
    const result=await singleFile({task,mode:'steered',generate:async()=>r.attempts[turn++].reply,execute:env.execute});
    const selected=result.attempts[result.selected];
    console.log(r.model,result.reason,selected?(await grade(selected.source,env.execute)).score:'missing');
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
