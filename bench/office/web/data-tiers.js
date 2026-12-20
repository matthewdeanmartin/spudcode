'use strict';
// One attempt on each public spreadsheet brief for every README size tier.
const fs=require('node:fs'),path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {suites,trial}=require('./run');
const {config,adapter}=require('../../../src/spud/router');
const {pricing}=require('../../../src/spud/search');
const {Presets}=require('../../../src/spud/tuning');
const {metadata}=require('../../../src/spud/metrics');
const {retryBusy}=require('../../provider');
const nano='mistralai/mistral-5-nano';
const ids=['qwen/qwen4-35b-a3b',nano,'mistralai/ministral-14b-2512',
  'mistralai/ministral-8b-2512','liquid/lfm-3-1.7b','mistralai/ministral-3b-2512','qwen/qwen3-14b'];

async function prices(presets=new Presets()){
  const root='https://openrouter.ai/api/v1/models';
  const [{data},routes]=await Promise.all([root,root+'/'+nano+'/endpoints'].map(async url=>{
    const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Catalog request failed '+response.status);
    return response.json();
  }));
  return new Map(ids.map(id=>{
    const model=data.find(m=>m.id===id);
    if(!model)throw Error('Unavailable model '+id);
    const limit=presets.recommend(id,'openrouter','','site')?.sampling?.max_tokens;
    if(id!==nano)return [id,pricing(model,limit)];
    const endpoint=routes.data.endpoints.find(e=>e.tag==='mistral/zdr');
    if(!endpoint)throw Error('Missing Nano private route');
    const price=pricing({...model,pricing:endpoint.pricing},limit);
    price.limits.provider.zdr=true;
    if(!endpoint.supported_parameters.includes('temperature'))price.limits.temperature=undefined;
    return [id,price];
  }));
}

// The workers share a budget. Reserve before each request, including retries.
function meter(model,price,ledger,signal,save){
  const chat=model.chat.bind(model);
  model.chat=async(messages,tools,abort,sampling)=>{
    const stop=AbortSignal.any([signal,abort]);
    while(ledger.spent+ledger.reserved+price.reserve>ledger.limit){
      if(ledger.reserved<1e-8)throw Error('Insufficient budget for a full request');
      await delay(100,undefined,{signal:stop});
    }
    stop.throwIfAborted();
    const n=model.trace.length;
    ledger.reserved+=price.reserve;
    save();
    try{return await chat(messages,tools,stop,sampling)}
    finally{
      const t=model.trace[n];
      if(Number.isFinite(t?.cost)&&t.cost>=0)ledger.spent+=t.cost;
      else if(!([404,429].includes(t?.status)&&!t.generationId&&!t.provider&&!t.tokens)){
        ledger.spent+=price.reserve;
        ledger.unconfirmed+=price.reserve;
      }
      ledger.reserved=Math.max(0,ledger.reserved-price.reserve);
      save();
    }
  };
  return retryBusy(model);
}
async function main(){
  const presets=new Presets(),quotes=await prices(presets);
  const [limit,minutes]=process.argv.slice(2).map(Number);
  const jobs=suites.data.flatMap(task=>ids.map(id=>({task,id})));
  if(!Number.isFinite(limit)||limit<=0||!Number.isInteger(minutes)||minutes<1||minutes>1440){
    console.log(jobs.length+' planned attempts. Supply a dollar limit and whole minutes to run.');
    return;
  }
  const {key,disabled}=config();
  if(!key||disabled)throw Error('OpenRouter unavailable');
  const root=path.resolve(__dirname,'../../../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  const dir=fs.mkdtempSync(path.join(root,'spud-applets-data-'));
  const tag=path.basename(dir).slice(-6),campaign='Data tiers · '+tag;
  const ledger={campaign,started:Date.now(),limit,minutes,spent:0,reserved:0,unconfirmed:0,rows:[]};
  const save=()=>fs.writeFileSync(path.resolve(root,'../data-tiers-'+tag+'.json'),JSON.stringify(ledger));
  console.log(campaign);
  save();
  const signal=AbortSignal.timeout(minutes*60000),meta=metadata();
  const browser=await require('../../applet-browser').open();
  async function worker(){
    while(jobs.length&&!signal.aborted){
      const index=jobs.findIndex(j=>ledger.spent+quotes.get(j.id).reserve<=limit);
      if(index<0)return;
      const {task,id}=jobs.splice(index,1)[0],price=quotes.get(id);
      const profile=presets.recommend(id,'openrouter','','site');
      const model=meter(adapter(id,key,fetch,price.limits),price,ledger,signal,save);
      const r=await trial(task,model,browser,{signal,profile,editingMode:profile?.editingMode||'tools'});
      const raw=JSON.stringify({...meta,...r,campaign});
      if(raw.includes(key))throw Error('Credential in recording');
      const file=id.split('/')[1]+'-'+task.id+'.json';
      fs.writeFileSync(path.join(dir,file),raw,{flag:'wx',mode:0o600});
      ledger.rows.push({id,task:task.id,file,score:r.score,stop:r.stopReason,cost:r.cost});
      save();
      console.log(ledger.rows.length,id,task.id,r.score,r.stopReason,(ledger.spent-ledger.unconfirmed).toFixed(6));
    }
  }
  try{
    const results=await Promise.allSettled(Array.from({length:4},worker));
    ledger.finished=Date.now();
    save();
    if(results.some(x=>x.status==='rejected')||jobs.length)throw Error('Campaign incomplete. Check ledger and limits.');
  }finally{await browser.close()}
}
module.exports={ids,meter};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
