'use strict';
const fs=require('node:fs');
const {report}=require('../ui/replay');
const {clean}=require('../src/spud/events');
async function main(){
  let [, ,input,output]=process.argv;
  if(!input&&process.stdin.isTTY){
    const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
    try{
      input=await rl.question('Session JSON path? ');
      output=await rl.question('New .site.html, .html or .md path (Enter for terminal)? ');
    }finally{rl.close()}
  }
  if(!input||output&&!/\.(html|md)$/i.test(output))throw Error('Usage: npm run report -- session.json [report.site.html|report.html|report.md]');
  const data=JSON.parse(fs.readFileSync(input,'utf8'));
  if(!Array.isArray(data?.events)||!data.events.length)throw Error('Expected a session with recorded events.');
  const body=/\.site\.html$/i.test(output)?require('../ui/viewer').sessionSite(data):report(data,/\.html$/i.test(output));
  if(output)fs.writeFileSync(output,body,{flag:'wx',mode:0o600});
  else process.stdout.write(clean(body));
}
main().catch(e=>{console.error(clean(e.message));process.exitCode=1});
