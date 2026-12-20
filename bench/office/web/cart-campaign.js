'use strict';
// Explicit opt-in. Each invocation shares a single persisted campaign ledger.
const fs=require('node:fs'),path=require('node:path');
const {suites,trial}=require('./run');
const {adapter,config}=require('../../../src/spud/router');
const {ids,meter}=require('./data-tiers');
const models=[...ids,'openai/gpt-6-luna','anthropic/claude-haiku-5.5','google/gemini-2.5-flash-lite','deepseek/deepseek-v4.1-flash','z-ai/glm-5.3-flash'];
const root=path.resolve(__dirname,'../../../.smallcode/benchmarks');
function quote(m){
  if(!m?.supported_parameters.includes('tools'))throw Error('Missing tools');
  const p=m.pricing;
  const cap=n=>Math.ceil(Number(n)*1e9-1e-7)/1000;
  const prompt=cap(p.prompt),completion=cap(p.completion);
  if(!(prompt>0&&prompt<=0.3&&completion>0&&completion<=1)||+p.request>0)throw Error('Rate outside pilot limits');
  // Text only, no paid plugins. Reject long prompts before dispatch. Leave headroom for
  // chat templates, cache writes and reasoning. Never send cache-control directives.
  const input=Math.max(prompt,cap(p.input_cache_write||0),cap(p.input_cache_write_1h||0));
  const max_tokens=4096;
  const reserve=(96000*input+max_tokens*(completion+cap(p.internal_reasoning||0)))/1e6;
  const limits={max_tokens,provider:{max_price:{prompt,completion,request:0},allow_fallbacks:false}};
  if(!m.supported_parameters.includes('temperature'))limits.temperature=undefined;
  return {limits,reserve};
}
async function main(){
  const [run,phase,which='all',...selected]=process.argv.slice(2);
  if(!/^[a-z0-9-]{1,32}$/.test(run)||!['stock','hard','returns'].includes(phase)||!['all','baseline','guided','agent-scripts'].includes(which)||!selected.every(id=>models.includes(id)))throw Error('Specify campaign, stock, hard or returns, and optional condition and model IDs');
  if(process.env.SPUD_CART_LIVE!=='yes')return console.log('Dry run. Set SPUD_CART_LIVE=yes to spend up to $0.90 for this campaign.');
  const {key,disabled}=config();
  if(!key||disabled)throw Error('OpenRouter unavailable');
  const catalog=(await (await fetch('https://openrouter.ai/api/v1/models',{signal:AbortSignal.timeout(15000)})).json()).data;
  const prices=new Map(models.map(id=>[id,quote(catalog.find(m=>m.id===id))]));
  const nano='mistralai/mistral-5-nano';
  const {data}=await (await fetch('https://openrouter.ai/api/v1/models/'+nano+'/endpoints')).json();
  const zdr=data.endpoints.find(e=>e.tag==='mistral/zdr');
  if(!zdr)throw Error('Nano private endpoint unavailable');
  const rate=quote(zdr);
  rate.limits.provider.zdr=true;
  prices.set(nano,rate);
  const dir=path.join(root,'spud-applets-cart-'+run);
  fs.mkdirSync(dir,{recursive:true});
  const ledgerPath=path.resolve(root,'../cart-cost-'+run+'.json');
  const ledger=fs.existsSync(ledgerPath)?JSON.parse(fs.readFileSync(ledgerPath)):{limit:0.90,reserved:0,spent:0,unconfirmed:0,rows:[]};
  if(ledger.reserved>1e-8||ledger.limit!==0.90)throw Error('Review outstanding reservations first.');
  const save=()=>fs.writeFileSync(ledgerPath,JSON.stringify(ledger,null,2));
  const task=phase==='stock'?suites.sites.find(t=>t.id==='stock-cart'):require('./lot-desk')[phase==='returns'?'returns':'task'];
  const jobs=(which==='all'?['baseline','guided','agent-scripts']:[which]).flatMap(condition=>(selected.length?selected:models).map(id=>({condition,id})))
    .filter(j=>!ledger.rows.some(r=>r.id===j.id&&r.phase===phase&&r.condition===j.condition&&r.score!=null));
  const signal=AbortSignal.timeout(45*60000);
  const browser=await require('../../applet-browser').open();
  async function worker(){
    while(jobs.length&&!signal.aborted){
      const {condition,id}=jobs.shift(),price=prices.get(id);
      if(ledger.spent+price.reserve>ledger.limit)return;
      const model=adapter(id,key,fetch,price.limits);
      const metered=meter(model,price,ledger,signal,save),chat=metered.chat.bind(metered);
      metered.chat=async(messages,tools,...rest)=>{
        if(Buffer.byteLength(JSON.stringify([messages,tools]))>64000||messages.length>120)throw Error('Pilot input limit');
        return chat(messages,tools,...rest);
      };
      const r=await trial(task,model,browser,{signal,condition});
      const file=[phase,condition,id.split('/')[1],ledger.rows.length].join('-')+'.json';
      const raw=JSON.stringify({...r,condition,campaign:'Cart pilot · '+run+' · '+condition});
      if(raw.includes(key))throw Error('Credential in recording');
      fs.writeFileSync(path.join(dir,file),raw,{flag:'wx',mode:0o600});
      ledger.rows.push({id,phase,condition,file,score:r.score,stop:r.stopReason,cost:r.cost,seconds:Math.round(r.elapsedMs/1000),calls:r.toolCalls});
      save();
      console.log(ledger.rows.length,phase,condition,id,r.score,r.stopReason,(ledger.spent-ledger.unconfirmed).toFixed(6),ledger.unconfirmed.toFixed(4));
    }
  }
  try{
    const results=await Promise.allSettled(Array.from({length:6},worker));
    for(const result of results)if(result.status==='rejected')throw result.reason;
  }finally{await browser.close()}
}
module.exports={models,quote};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
