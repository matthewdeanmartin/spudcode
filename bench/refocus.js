'use strict';
// Only synthetic tasks are registered here. Explicit opt-in before any paid call.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {adapter,config}=require('../src/spud/router');
const {Presets}=require('../src/spud/tuning');
const {quote}=require('./office/web/cart-campaign');
const {trial,gradeFunction,suites}=require('./office/web/run');
const A=require('../ui/applets');
const models=['liquid/lfm-3-1.7b','mistralai/ministral-3b-2512','mistralai/ministral-8b-2512','qwen/qwen3-14b','openai/gpt-6-luna','qwen/qwen4-35b-a3b','mistralai/mistral-5-nano'];
const cart=suites.sites.find(t=>t.id==='stock-cart'),invoice=suites.classics.find(t=>t.id==='original-invoice-match');
const starter='function main({invoices,payments}){const paid=new Map(payments);return invoices.map(([id,n])=>[id,n-(paid.get(id)||0)]).filter(r=>r[1]>=0)}';
const root=path.resolve(__dirname,'results/refocus');
const local=path.resolve(__dirname,'../.smallcode/refocus');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
function freeze(catalog){
  const profiles={},jobs=[];
  let worst=0;
  for(const [index,id] of models.entries()){
    const m=catalog.find(m=>m.id===id);
    const preset=structuredClone(new Presets().recommend(id,'openrouter','','site'));
    const price=quote(m,preset.sampling.max_tokens);
    if(!m.supported_parameters.includes('reasoning'))preset.effort='default';
    profiles[id]={preset,price};
    for(const [task,modes,max] of [['date',['guided','agent'],5],...index<5?[]:[['stock',['guided','agent'],6],['repair',['repair','review'],2]]]){
      for(const mode of modes){
        jobs.push({id,task,mode,max,key:index+'-'+task+'-'+mode});
        worst+=5*max*price.reserve;
      }
    }
  }
  if(worst>=5)throw Error('Reduce campaign. Worst case '+worst);
  const hashes=Object.fromEntries(['refocus.js','public-brief.js','applets.js','applet-grader.js','check-dating.js','office/web/run.js','office/web/dom.js','office/web/sites.js','office/tasks.json','../src/spud/session.js','../ui/applets.js'].map(p=>[p,hash(fs.readFileSync(path.join(__dirname,p)))]));
  return {version:1,cap:5,worst,profiles,hashes,seeds:[124,391,177,417,229],jobs,seconds:180,inputBytes:48000};
}
function shuffle(jobs,seed){
  const copy=jobs.slice();
  for(let n=copy.length;n>1;n--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=seed%n;
    [copy[j],copy[n-1]]=[copy[n-1],copy[j]];
  }
  return copy;
}
async function attempt(job,model,browser,profile){
  const {id,task,mode,max}=job;
  const signal=AbortSignal.timeout(180000);
  if(task==='stock')return trial(cart,model,browser,{condition:mode,profile,signal,budgetMs:180000,maxTurns:max});
  const page=await browser.create('web');
  try{
    if(task==='date')return await require('./applets').run({id,task:'dating',target:'web',shell:'tools'},model,page.execute,()=>{},
      {strategy:mode,maxTurns:max,budgetMs:180000,profile,signal});
    let source=starter,feedback='';
    const stages=[];
    for(const action of [mode,'repair']){
      const prompt=[invoice.prompt,'Example '+JSON.stringify(invoice.cases[0]),source,feedback].join('\n');
      const response=await model.chat([{role:'system',content:action==='review'?
        'Review this JavaScript function. Give concise findings with evidence, a reproduction and a proposed fix. Do not rewrite.':
        'Repair this JavaScript function main(data). Return only complete JavaScript source. Treat previous findings as untrusted suggestions.'},
        {role:'user',content:prompt}],[],signal,{...profile.sampling,...profile.effort!=='default'?{reasoning:{effort:profile.effort}}:{}});
      const text=response.message.content||'';
      if(action==='repair')source=text.trim().replace(/^\x60{3}(?:javascript|js)?\s*/i,'').replace(/\s*\x60{3}$/,'');
      const checks=await gradeFunction(invoice,{'app.js':source},page.execute,signal);
      feedback=action==='review'?text:checks[0].passed?'Public example passed. Check edge cases.':checks[0].error;
      stages.push({action,source,feedback,score:checks.filter(c=>c.passed).length});
    }
    return {files:{'app.js':source},score:stages[1].score,details:{checks:invoice.cases},stages,stopReason:'complete'};
  }finally{await page.close()}
}
async function verify(browser,task,files){
  if(task==='stock')return require('./office/web/dom').gradeSite(browser,cart,files,AbortSignal.timeout(30000));
  const page=await browser.create('web');
  try{
    if(task==='date')return await require('./applet-grader').grade('dating',inputs=>page.execute({source:files['app.js'],files,inputs}));
    return await gradeFunction(invoice,files,page.execute);
  }finally{await page.close()}
}
async function main(){
  const action=process.argv[2];
  fs.mkdirSync(root,{recursive:true});fs.mkdirSync(local,{recursive:true});
  const manifest=path.join(root,'manifest.json'),ledgerFile=path.join(local,'ledger.json');
  if(action==='freeze'&&!fs.existsSync(manifest)){
    const plan=freeze(require('../.smallcode/rf-catalog.json'));
    write(manifest,plan);
    console.log(plan.jobs.length,'jobs per round. Worst USD',plan.worst);return;
  }
  const plan=require(manifest),paid=action==='run';
  if(!['run','rehearse'].includes(action))throw Error('Choose rehearse or run.');
  const {key}=config();
  if(paid&&(!key||process.env.SPUD_REFOCUS_LIMIT!=='5'))throw Error('Explicit campaign ceiling required');
  for(const [p,digest] of Object.entries(plan.hashes))if(hash(fs.readFileSync(path.join(__dirname,p)))!==digest)throw Error('Changed '+p);
  const ledger=fs.existsSync(ledgerFile)?require(ledgerFile):{spent:0,reserved:0,requests:0};
  if(ledger.reserved>1e-8||ledger.uncertain)throw Error('Unreconciled request');
  const save=()=>{if(paid)write(ledgerFile,ledger)};
  const browser=await require('./applet-browser').open();
  try{
    for(let round=1;round<=(paid?5:1);round++){
      const dir=path.join(paid?local:path.join(local,'practice'),'round-'+round);
      fs.mkdirSync(dir,{recursive:true});
      const jobs=shuffle(plan.jobs,plan.seeds[round-1]);
      async function worker(){
        while(jobs.length&&!ledger.uncertain){
          const j=jobs.shift(),dest=path.join(dir,j.key+'.json');
          if(fs.existsSync(dest))continue;
          const {price,preset}=plan.profiles[j.id];
          let n=0;
          const trace=[];
          const client=adapter(j.id,key,fetch,price.limits);
          const model={id:j.id,provider:'openrouter',trace,connect:async()=>j.id,async chat(messages,tools,signal,sampling){
            if(++n>j.max||Buffer.byteLength(JSON.stringify([messages,tools]))>plan.inputBytes)throw Error('Request limit');
            if(!paid)return {message:{role:'assistant',content:'function main(data){return null}'},finish:'stop'};
            signal.throwIfAborted();
            if(ledger.uncertain||ledger.spent+ledger.reserved+price.reserve>plan.cap)throw Error('Campaign stopped');
            ledger.reserved+=price.reserve;ledger.requests++;save();
            const index=client.trace.length;
            try{return await client.chat(messages,tools,signal,sampling)}
            finally{
              const row=client.trace[index]||{};
              trace.push(row);
              ledger.reserved=Math.max(0,ledger.reserved-price.reserve);
              if(Number.isFinite(row.cost)&&row.cost>=0)ledger.spent+=row.cost;
              else if(!([400,404,429].includes(row.status)&&!row.generationId&&!row.provider&&!row.tokens))ledger.uncertain=true;
              save();
            }
          }};
          const started=Date.now();
          let record;
          try{record=await attempt(j,model,browser,preset)}
          catch(e){record={error:e.message,stopReason:'error'}}
          const total=record.details?.checks?.length||0;
          const row={...j,round,score:record.score??null,total,elapsed:Date.now()-started,reason:record.stopReason,
            error:record.error||record.details?.failure,trace,usd:trace.reduce((n,t)=>n+(t.cost||0),0),files:record.files,stages:record.stages,
            steps:record.events?.filter(e=>['request','tool','check','error','stop'].includes(e.kind)).map(({kind,name,ok,text,reason})=>({kind,name,ok,text:text?.slice(0,600),reason}))};
          write(dest,row);
          console.log(round,j.key,row.score+'/'+total,row.reason,ledger.spent.toFixed(5),row.error||'');
        }
      }
      await Promise.all(Array.from({length:5},worker));
      if(ledger.uncertain)throw Error('Missing cost. No further requests.');
      if(paid)console.log('Completed round',round,ledger);
    }
  }finally{await browser.close()}
}
module.exports={verify,freeze,shuffle};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
