'use strict';
// Separate follow-up. Keep the original catalog-ceiling 404s in the main series.
const path=require('node:path'),fs=require('node:fs');
const {adapter,config}=require('../src/spud/router');
const {shuffle,verify}=require('./refocus');
const {gradeFunction,suites,trial}=require('./office/web/run');
const {quote}=require('./office/web/cart-campaign');
const invoice=suites.classics.find(t=>t.id==='original-invoice-match');
const cart=suites.sites.find(t=>t.id==='stock-cart');
const base=require('./results/refocus/manifest.json');
const id='mistralai/mistral-5-nano';
const root=path.join(__dirname,'results/refocus');
const dir=path.resolve(__dirname,'../.smallcode/nano-zdr');
const save=(p,value)=>fs.writeFileSync(p,JSON.stringify(value,null,2)+'\n');
const starter='function main({invoices,payments}){const paid=new Map(payments);return invoices.map(([id,n])=>[id,n-(paid.get(id)||0)]).filter(r=>r[1]>=0)}';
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
async function main(){
  const manifest=path.join(root,'nano-zdr.json');
  const ledgerFile=path.join(dir,'ledger.json');
  fs.mkdirSync(dir,{recursive:true});
  if(process.argv[2]==='freeze'&&!fs.existsSync(manifest)){
    const {data}=await (await fetch('https://openrouter.ai/api/v1/models/'+id+'/endpoints')).json();
    const endpoint=data.endpoints.find(e=>e.tag==='mistral/zdr');
    const preset=base.profiles[id].preset;
    const price=quote(endpoint,preset.sampling.max_tokens);
    price.limits.provider.zdr=true;
    const jobs=base.jobs.filter(j=>j.id===id);
    const worst=jobs.reduce((s,j)=>s+5*j.max*price.reserve,0);
    if(worst>1.1)throw Error('Supplement too costly');
    const plan={id,jobs,preset,price,worst,seeds:base.seeds,requestBytes:base.inputBytes};
    save(manifest,plan);console.log(price,worst);return;
  }
  if(process.argv[2]!=='run'||process.env.SPUD_REFOCUS_LIMIT!=='5')throw Error('Choose a supplemental action and set the campaign limit');
  const plan=require(manifest),{key}=config();
  const original=require('../.smallcode/refocus/ledger.json');
  const remaining=base.jobs.reduce((s,j)=>s+2*j.max*base.profiles[j.id].price.reserve,0);
  if(!key||!fs.existsSync(path.join(root,'round-3.json'))||original.spent+remaining+plan.worst>5)throw Error('Check combined ceiling');
  const ledger=fs.existsSync(ledgerFile)?require(ledgerFile):{spent:0,reserved:0,unconfirmed:0,requests:0};
  if(ledger.reserved>1e-8)throw Error('Pending request');
  const browser=await require('./applet-browser').open();
  try{
    for(const [i,seed] of plan.seeds.entries()){
      const queue=shuffle(plan.jobs,seed);
      async function worker(){
        while(queue.length){
          const job=queue.shift(),dest=path.join(dir,(i+1)+'-'+job.key+'.json');
          if(fs.existsSync(dest))continue;
          const client=adapter(id,key,fetch,plan.price.limits);
          const reserve=plan.price.reserve;
          let calls=0;
          const model={...client,async chat(messages,tools,signal,sampling){
            if(++calls>job.max||Buffer.byteLength(JSON.stringify([messages,tools]))>plan.requestBytes||
              ledger.spent+ledger.reserved+reserve>plan.worst+1e-8)throw Error('Supplement limit');
            signal.throwIfAborted();
            ledger.reserved+=reserve;ledger.requests++;save(ledgerFile,ledger);
            const n=client.trace.length;
            try{return await client.chat(messages,tools,signal,sampling)}
            finally{
              const t=client.trace[n]||{};
              if(Number.isFinite(t.cost))ledger.spent+=t.cost;
              else if(!([400,404,429].includes(t.status)&&!t.generationId&&!t.provider&&!t.tokens)){
                ledger.unconfirmed+=reserve;ledger.spent+=reserve;
              }
              ledger.reserved=Math.max(0,ledger.reserved-reserve);save(ledgerFile,ledger);
            }
          }};
          const start=Date.now();
          let r;
          try{r=await attempt(job,model,browser,plan.preset)}catch(e){r={stopReason:'error',error:e.message}}
          const traced=model.trace.map(({generationId,...row})=>row);
          const record={...job,round:i+1,score:r.score??null,total:r.details?.checks?.length||0,trace:traced,
            elapsed:Date.now()-start,reason:r.stopReason,error:r.error,files:r.files,stages:r.stages,usd:traced.reduce((s,t)=>s+(t.cost||0),0)};
          save(dest,record);
          console.log(i+1,job.key,record.score,traced.at(-1)?.status,ledger.spent);
        }
      }
      await Promise.all([worker(),worker(),worker()]);
    }
    const results=[];
    for(const file of fs.readdirSync(dir).filter(f=>/^\d-.*json$/.test(f))){
      const row=require(path.join(dir,file));
      if(row.files&&row.score!=null){
        try{row.audit=(await verify(browser,row.task,row.files)).filter(c=>c.passed).length}
        catch(e){row.auditError=e.message}
      }
      results.push(row);
    }
    save(path.join(root,'nano-zdr-results.json'),{ledger,results});
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
