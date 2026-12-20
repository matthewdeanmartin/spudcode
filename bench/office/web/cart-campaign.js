'use strict';
// Explicit opt-in. Each invocation shares a single persisted campaign ledger.
const fs=require('node:fs'),path=require('node:path');
const {suites,trial}=require('./run');
const {adapter,config}=require('../../../src/spud/router');
const {ids,meter}=require('./data-tiers');
const models=[...ids,'openai/gpt-6-luna','anthropic/claude-haiku-5.5','google/gemini-2.5-flash-lite','deepseek/deepseek-v4.1-flash','z-ai/glm-5.3-flash'];
const root=path.resolve(__dirname,'../../../.smallcode/benchmarks');
function quote(m,requested=4096){
  if(!m?.supported_parameters.includes('tools'))throw Error('Missing tools');
  const p=m.pricing;
  const cap=n=>Math.ceil(Number(n)*1e9-1e-7)/1000;
  const prompt=cap(p.prompt),completion=cap(p.completion);
  if(!(prompt>0&&prompt<=0.3&&completion>0&&completion<=1)||+p.request>0)throw Error('Rate outside pilot limits');
  // Text only, no paid plugins. Reject long prompts before dispatch. Leave headroom for
  // chat templates, cache writes and reasoning. Never send cache-control directives.
  const input=Math.max(prompt,cap(p.input_cache_write||0),cap(p.input_cache_write_1h||0));
  const max_tokens=Math.min(requested,m.top_provider?.max_completion_tokens??requested);
  if(!Number.isSafeInteger(max_tokens)||max_tokens<1||max_tokens>131072)throw Error('Invalid response limit');
  const reserve=(96000*input+max_tokens*(completion+cap(p.internal_reasoning||0)))/1e6;
  const limits={max_tokens,provider:{max_price:{prompt,completion,request:0},allow_fallbacks:false}};
  if(!m.supported_parameters.includes('temperature'))limits.temperature=undefined;
  return {limits,reserve};
}
async function main(){
  const [run,phase,which='all',...selected]=process.argv.slice(2);
  const optimized=run?.startsWith('tuned-'),calibrate=['invoice','conflict'].includes(phase);
  if(!/^[a-z0-9-]{1,32}$/.test(run)||!['stock','hard','returns',...(optimized?['invoice','conflict','repair']:[])].includes(phase)||!['all','baseline','guided','agent-scripts'].includes(which)||!selected.every(id=>models.includes(id)))throw Error('Specify campaign, stock, hard or returns, and optional condition and model IDs');
  const ceiling=optimized?0.54:0.90;
  if(process.env.SPUD_CART_LIVE!=='yes')return console.log('Dry run. Set SPUD_CART_LIVE=yes to spend up to $'+ceiling.toFixed(2)+' for this campaign.');
  const {key,disabled}=config();
  if(!key||disabled)throw Error('OpenRouter unavailable');
  const catalog=(await (await fetch('https://openrouter.ai/api/v1/models',{signal:AbortSignal.timeout(15000)})).json()).data;
  const sources=new Map(catalog.map(m=>[m.id,m]));
  const nano='mistralai/mistral-5-nano';
  const {data}=await (await fetch('https://openrouter.ai/api/v1/models/'+nano+'/endpoints')).json();
  const zdr=data.endpoints.find(e=>e.tag==='mistral/zdr');
  if(!zdr)throw Error('Nano private endpoint unavailable');
  sources.set(nano,zdr);
  const {candidates,winner}=require('./calibration');
  const dir=path.join(root,'spud-applets-cart-'+run);
  fs.mkdirSync(dir,{recursive:true});
  const ledgerPath=path.resolve(root,'../cart-cost-'+run+'.json');
  const ledger=fs.existsSync(ledgerPath)?JSON.parse(fs.readFileSync(ledgerPath)):{limit:ceiling,reserved:0,spent:0,unconfirmed:0,rows:[]};
  if(ledger.reserved>1e-8||ledger.limit!==ceiling)throw Error('Review outstanding reservations first.');
  const save=()=>fs.writeFileSync(ledgerPath,JSON.stringify(ledger,null,2));
  if(optimized&&!calibrate){
    if(!ledger.rows.some(r=>r.phase==='conflict')||!ledger.rows.some(r=>r.phase==='invoice'))throw Error('Run both calibration tasks first.');
    ledger.frozen??=Object.fromEntries([...new Set(ledger.rows.filter(r=>['invoice','conflict'].includes(r.phase)&&r.score!=null).map(r=>r.id))].map(id=>[id,winner(ledger.rows,id)]));
    save();
  }
  if(calibrate&&ledger.frozen)throw Error('Calibration already frozen.');
  const task=calibrate?suites.sites.find(t=>t.id===(phase==='invoice'?'invoice-editor':'conflict-desk')):phase==='stock'?suites.sites.find(t=>t.id==='stock-cart'):require('./lot-desk')[phase==='returns'?'returns':'task'];
  if(optimized&&['hard','returns'].includes(phase)){
    task.prompt=require('./lot-brief')(phase==='returns');
    task.version=2;
  }
  const jobs=(calibrate?['standard','alternate']:which==='all'?['baseline','guided','agent-scripts']:[which]).flatMap(condition=>(selected.length?selected:ledger.frozen?Object.keys(ledger.frozen):models).map(id=>({condition,id})))
    .filter(j=>!ledger.rows.some(r=>r.id===j.id&&r.phase===phase&&r.condition===j.condition&&r.score!=null));
  const signal=AbortSignal.timeout(45*60000);
  const browser=await require('../../applet-browser').open();
  async function worker(){
    while(jobs.length&&!signal.aborted){
      const {condition,id}=jobs.shift();
      const profile=optimized?(calibrate?candidates(id)[Number(condition==='alternate')]:ledger.frozen[id]):undefined;
      if(optimized&&!profile)throw Error('Missing calibration for '+id);
      const price=quote(sources.get(id),profile?.sampling.max_tokens);
      if(id===nano)price.limits.provider.zdr=true;
      if(ledger.spent+price.reserve>ledger.limit)return;
      const model=adapter(id,key,fetch,price.limits);
      const metered=meter(model,price,ledger,signal,save),chat=metered.chat.bind(metered);
      metered.chat=async(messages,tools,...rest)=>{
        if(Buffer.byteLength(JSON.stringify([messages,tools]))>64000||messages.length>120)throw Error('Pilot input limit');
        return chat(messages,tools,...rest);
      };
      const r=phase==='repair'?await require('./ralph').run(model,browser,{signal,condition,profile}):await trial(task,model,browser,{signal,condition:calibrate?'baseline':condition,profile:profile??null});
      const file=[phase,condition,id.split('/')[1],ledger.rows.length].join('-')+'.json';
      const raw=JSON.stringify({...r,condition,campaign:'Cart pilot · '+run+' · '+condition});
      if(raw.includes(key))throw Error('Credential in recording');
      fs.writeFileSync(path.join(dir,file),raw,{flag:'wx',mode:0o600});
      ledger.rows.push({id,phase,condition,profile,...(phase==='hard'&&condition==='baseline'?{contextKiB:48}:{}),file,score:r.score,stop:r.stopReason,cost:r.cost,seconds:Math.round(r.elapsedMs/1000),calls:r.toolCalls});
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
