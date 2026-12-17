'use strict';
const {adapter,disabled,config}=require('../src/spud/router');
const fs=require('node:fs');
const path=require('node:path');
const {run}=require('./spud');
const cohort=require('./results/capability-v1.json').map(r=>r.model);
// Explicit opt-in keeps the historical ten-model --all comparison stable.
const challengers=['amazon/nova-micro-v1','cohere/command-r7b-12-2024'];
const shellApps=Object.keys(require('./shells').definitions);
const hunts=Object.keys(require('./hunt').definitions);
function schedule(selection,ids){
  const suite=selection==='hunt'||selection==='shells'||selection==='suite'||selection==='cli-pair';
  const apps=selection==='hunt'?hunts:selection==='shells'?shellApps:selection==='cli-pair'?['password','reader']:suite?['password','reader','dating','kiosk']:[selection];
  const queue=apps.flatMap((_,round)=>ids.map((id,i)=>({id,app:apps[(round+i)%apps.length]})));
  return {queue,suite};
}
function retryBusy(client,sleep=require('node:timers/promises').setTimeout){
  const chat=client.chat.bind(client);
  client.chat=async(messages,schemas,signal,...rest)=>{
    for(let n=0;;n++){
      try{return await chat(messages,schemas,signal,...rest)}
      catch(e){
        if(signal.aborted||n>=3||!/^OpenRouter failure (?:429 |\d+ code 429$)/.test(e.message))throw e;
        await sleep([5000,15000,30000][n],undefined,{signal});
      }
    }
  };
  return client;
}
async function main(args){
  if(disabled(process.env)){console.log('Skipped real-model benchmark in CI');return}
  const selection=['--hunt',...hunts.map(a=>'--'+a),'--shells',...shellApps.map(a=>'--'+a),'--suite','--cli-pair','--kiosk','--password','--reader','--dating'].includes(args[0])?args.shift().slice(2):'dating';
  if(args.includes('--teach')){process.env.SPUD_TEACH='1';args=args.filter(a=>a!=='--teach')}
  const paired=selection==='hunt'&&args.includes('--pair');
  if(paired)args=args.filter(a=>a!=='--pair');
  const variant=args.includes('--variant=b')?'b':'a';
  args=args.filter(a=>a!=='--variant=b');
  const option=args.find(a=>a.startsWith('--shell='));
  const shell=option?.slice(8)||process.env.SPUD_SHELL||'auto';
  require('../src/spud/shells').select(shell,'python');
  if(option)args=args.filter(a=>a!==option);
  const mode=args.includes('--tdd')?'tdd':args.includes('--template')?'template':'guided';
  args=args.filter(a=>a!=='--template'&&a!=='--tdd');
  const ids=args.length===1&&args[0]==='--all'?[...cohort]:args.length===1&&args[0]==='--challengers'?[...challengers]:[...args];
  if(new Set(ids).size!==ids.length||!ids.length||ids.some(id=>!cohort.includes(id)&&!challengers.includes(id)))throw Error('Choose --all, --challengers or explicit benchmark model IDs');
  const {key}=config();
  if(!key)throw Error('Missing OpenRouter key in ../.env');
  const base=path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(base,{recursive:true});
  const {metadata,summary}=require('../src/spud/metrics');
  const build=metadata();
  const stats=path.join(base,'analytics');
  fs.mkdirSync(stats,{recursive:true,mode:0o700});
  const {queue,suite}=schedule(selection,ids);
  const dir=fs.mkdtempSync(path.join(base,'spud-'+selection+'-'));
  console.log(dir);
  const other=paired?fs.mkdtempSync(path.join(base,'spud-hunt-')):dir;
  if(paired){
    console.log(other);
    const first=queue.splice(0);
    for(const pass of [0,1])for(const job of first){
      queue.push({...job,layout:(ids.indexOf(job.id)+pass)%2?'b':'a'});
    }
  }
  async function consume(){
    while(queue.length){
      const {id,app,layout=variant}=queue.shift();
      const start=Date.now();
      try{
        const seconds=hunts.includes(app)||shellApps.includes(app)?480:766;
        const client=adapter(id,key);
        const r=await run(hunts.includes(app)?retryBusy(client):client,undefined,app,{mode,variant:layout,record:true,shell,budgetMs:seconds*1000});
        const json=JSON.stringify(r,null,2);
        if(json.includes(key))throw Error('Unexpected credential in output');
        fs.writeFileSync(path.join(layout==='b'?other:dir,(suite?app+'-':'')+id.replace('/','-')+'.json'),json+'\n',{flag:'wx',mode:0o600});
        const row=summary({...r,...build,id:require('node:crypto').randomUUID(),seconds,started:start,status:'finished'});
        fs.writeFileSync(path.join(stats,row.id+'.summary.json'),JSON.stringify(row),{flag:'wx',mode:0o600});
        console.log(paired?layout+' '+app:app,id,r.score??'missing',r.stopReason,r.elapsedMs,r.toolCalls,r.trace.at(-1)?.status);
        if(r.score===null||r.stopReason==='error')process.exitCode=1;
      }catch(e){console.error(app,id,'runner failed',e.name,Date.now()-start);process.exitCode=2}
    }
  }
  await Promise.all(Array.from({length:paired?6:4},consume));
}
module.exports={disabled,adapter,main,schedule,retryBusy};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=2});
