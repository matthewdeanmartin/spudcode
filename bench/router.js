'use strict';
// Only this explicit integration entry point reads a provider key.
const fs=require('node:fs');
const path=require('node:path');
const {parseEnv}=require('node:util');
const {run}=require('./spud');
const cohort=require('./results/capability-v1.json').map(r=>r.model);
function disabled(env){return !!(env.CI || env.GITHUB_ACTIONS || env.GITHUB_RUN_ID)}
function adapter(id,key,send=fetch){
  const trace=[];
  return {id,trace,connect:async()=>id,async chat(messages,tools,signal){
    const response=await send('https://openrouter.ai/api/v1/chat/completions',{
      method:'POST',redirect:'error',signal,
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({model:id,messages,tools,stream:false})
    });
    const body=await response.json().catch(()=>({}));
    const choice=body.choices?.[0];
    trace.push({status:response.status,provider:body.provider,finish:choice?.finish_reason,
      tokens:body.usage?.completion_tokens,cost:body.usage?.cost});
    if(!response.ok||!choice?.message||choice.finish_reason==='error')
      throw Error('OpenRouter failure '+response.status+' code '+Number(body.error?.code||choice?.error?.code||0));
    return {message:choice.message,finish:choice.finish_reason,usage:body.usage};
  }};
}
async function main(args){
  if(disabled(process.env)){console.log('Skipped real-model benchmark in CI');return}
  const app=args[0]==='--kiosk'?'kiosk':'dating';
  if(app==='kiosk')args=args.slice(1);
  if(args.includes('--teach')){process.env.SPUD_TEACH='1';args=args.filter(a=>a!=='--teach')}
  const mode=args.includes('--tdd')?'tdd':args.includes('--template')?'template':'guided';
  args=args.filter(a=>a!=='--template'&&a!=='--tdd');
  const ids=args.length===1&&args[0]==='--all'?[...cohort]:[...args];
  if(!ids.length||ids.some(id=>!cohort.includes(id)))throw Error('Choose --all or model IDs from capability-v1');
  const config=parseEnv(fs.readFileSync(path.resolve(__dirname,'../../.env'),'utf8'));
  const key=config.OPENROUTER||config.OPENROUTER_API_KEY;
  if(!key)throw Error('Missing OpenRouter key in ../.env');
  const base=path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(base,{recursive:true});
  const dir=fs.mkdtempSync(path.join(base,'spud-'+app+'-'));
  console.log(dir);
  async function consume(){
    while(ids.length){
      const id=ids.shift();
      const start=Date.now();
      try{
        const r=await run(adapter(id,key),undefined,app,{mode});
        const json=JSON.stringify(r,null,2);
        if(json.includes(key))throw Error('Unexpected credential in output');
        fs.writeFileSync(path.join(dir,id.replace('/','-')+'.json'),json+'\n',{flag:'wx'});
        console.log(id,r.score??'missing',r.stopReason,r.elapsedMs,r.toolCalls,r.trace.at(-1)?.status);
        if(r.score===null||r.stopReason==='error')process.exitCode=1;
      }catch(e){console.error(id,'runner failed',e.name,Date.now()-start);process.exitCode=2}
    }
  }
  await Promise.all(Array.from({length:4},consume));
}
module.exports={disabled,adapter,main};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=2});
