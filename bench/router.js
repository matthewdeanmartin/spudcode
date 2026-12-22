'use strict';
const {adapter,disabled,config}=require('../src/spud/router');
const fs=require('node:fs');
const path=require('node:path');
const {run}=require('./spud');
const cohort=require('./results/capability-v1.json').map(r=>r.model);
// Explicit opt-in keeps the historical ten-model --all comparison stable.
const challengers=['amazon/nova-micro-v1','cohere/command-r7b-12-2024'];
const medium=require('./double-potato.json');
const doublePotato=[...medium.controls,...medium.models];
const shellApps=Object.keys(require('./shells').definitions);
const hunts=Object.keys(require('./hunt').definitions);
function chooseModels(selection,args){
  if(args.length===1){
    if(args[0]==='--all')return [...cohort];
    if(args[0]==='--challengers')return [...challengers];
    if(args[0]==='--double-potato'){
      // Stagger the three queues so the first requests go to different models.
      const offset=selection==='shells'?7:selection==='hunt'?14:0;
      return [...doublePotato.slice(offset),...doublePotato.slice(0,offset)];
    }
  }
  const allowed=new Set([...cohort,...challengers,...doublePotato]);
  if(!args.length||new Set(args).size!==args.length||args.some(id=>!allowed.has(id)))
    throw Error('Choose --all, --challengers, --double-potato or explicit benchmark model IDs');
  return [...args];
}
function schedule(selection,ids){
  const suite=selection==='hunt'||selection==='shells'||selection==='suite'||selection==='cli-pair';
  const apps=selection==='hunt'?hunts:selection==='shells'?shellApps:selection==='cli-pair'?['password','reader']:suite?['password','reader','dating','kiosk']:[selection];
  const queue=apps.flatMap((_,round)=>ids.map((id,i)=>({id,app:apps[(round+i)%apps.length]})));
  return {queue,suite};
}
const {retryBusy}=require('./provider');
async function main(args){
  if(disabled(process.env)){console.log('Skipped real-model benchmark in CI');return}
  if(args.length===1&&args[0]==='--double-potato')
    return Promise.all(['--suite','--shells','--hunt'].map(group=>main([group,'--template','--double-potato'])));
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
  const editingMode=args.includes('--whole-files')?'whole-files':'tools';
  if(editingMode==='whole-files'&&(mode!=='template'||selection==='hunt'||selection==='shells'||hunts.includes(selection)||shellApps.includes(selection)))
    throw Error('Use --whole-files with --template on the four project challenges.');
  args=args.filter(a=>!['--template','--tdd','--whole-files'].includes(a));
  const ids=chooseModels(selection,args);
  const {key}=config();
  if(!key)throw Error('Missing OpenRouter key in ../.env');
  const base=path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(base,{recursive:true});
  const {metadata,summary}=require('../src/spud/metrics');
  const build={...metadata(),campaign:args.includes('--double-potato')?'Double Potato':undefined};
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
        const {standard:tokenLimit,guard}=require('../src/spud/token-budget'),seconds=guard('openrouter');
        const client=adapter(id,key);
        const r=await run(client,undefined,app,{mode,editingMode,variant:layout,record:true,shell,tokenLimit,budgetMs:seconds*1000});
        Object.assign(r,build,{seconds,started:start});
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
  const wide=args.includes('--double-potato')&&['suite','hunt'].includes(selection);
  await Promise.all(Array.from({length:paired||wide?6:4},consume));
}
module.exports={disabled,adapter,main,schedule,chooseModels,retryBusy};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=2});
