'use strict';
const fs=require('node:fs'),path=require('node:path');
const {verify}=require('./refocus');
const dir=path.join(__dirname,'results/refocus');
const plan=require('./results/refocus/manifest.json');
const roundFile=n=>path.join(dir,'round-'+n+'.json');
const perfect=row=>row.total>0&&row.score===row.total;
const money=n=>n.toFixed(7);
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
async function audit(n){
  if(fs.existsSync(roundFile(n)))throw Error('Round already audited.');
  const raw=plan.jobs.map(j=>require('../.smallcode/refocus/round-'+n+'/'+j.key+'.json'));
  const browser=await require('./applet-browser').open();
  try{
    for(const row of raw){
      for(const call of row.trace)delete call.generationId;
      if(!row.files||row.score==null)continue;
      try{
        const checks=await verify(browser,row.task,row.files);
        row.audit=checks.filter(c=>c.passed).length;
        row.misses=checks.filter(c=>!c.passed).map(c=>c.name);
      }catch(e){row.auditError=e.message.slice(0,200)}
    }
  }finally{await browser.close()}
  fs.writeFileSync(roundFile(n),JSON.stringify(raw,null,2)+'\n');
}
function report(n){
  const rows=Array.from({length:n},(_,i)=>require(roundFile(i+1))).flat();
  const cols=['round','id','task','mode','score','total','audit','reason','elapsed','usd','requests','toolFailures','cachedInput','misses'];
  const csv=rows.map(row=>{
    const r={...row,usd:money(row.usd),requests:row.trace.length,toolFailures:(row.steps||[]).filter(e=>e.kind==='tool'&&e.ok===false).length,
      cachedInput:row.trace.every(t=>Number.isFinite(t.cached))?sum(row.trace,t=>t.cached):null,misses:row.misses?.join(' | ')};
    return cols.map(c=>JSON.stringify(r[c]??'')).join(',');
  });
  fs.writeFileSync(path.join(dir,'runs.csv'),cols.join(',')+'\n'+csv.join('\n')+'\n');
  const graded=rows.filter(r=>r.score!=null&&r.total);
  const total=sum(rows,r=>r.usd),success=graded.filter(perfect);
  const diff=graded.filter(r=>r.audit!==r.score);
  const lines=['# Browser refocus · '+n+' of 5 rounds','',
    success.length+' perfect submissions among '+graded.length+' graded. '+(rows.length-graded.length)+' ungraded. OpenRouter reported $'+money(total)+' across '+sum(rows,r=>r.trace.length)+' requests. '+diff.length+' independent rechecks differed or failed.','',
    'Every round starts fresh. The same seven models get Second Date in Guided and unguided bounded modes. Qwen4 and Mistral Nano also get Stock Cart and an invoice repair with two equal-budget routes. One route edits twice. The other reviews the broken source before one edit. Only the public example feeds back. The invoice experiment uses direct source responses. All generated code runs inside the browser sandbox.','',
    'The reduced design keeps the full reservation under $5. It omits live workflow and state comparisons. The [manifest](manifest.json) freezes the model presets from earlier calibration, five shuffles and source hashes. Limits are five requests per date run, six for Stock Cart, two for invoices, 48,000 serialized input bytes per request and 180 seconds per submission. Prices use [OpenRouter’s model catalog](https://openrouter.ai/api/v1/models). These are hosted measurements. Cache token counts were unavailable.','',
    '| Model | Task | Mode | Perfect | Graded | Ungraded | USD | USD per perfect | Flips |','|---|---|---|---:|---:|---:|---:|---:|---:|'];
  for(const j of plan.jobs){
    const all=rows.filter(r=>r.key===j.key),ok=all.filter(perfect).length,count=all.filter(r=>r.score!=null&&r.total).length,usd=sum(all,r=>r.usd);
    const flips=all.slice(1).filter((r,i)=>r.score!=null&&all[i].score!=null&&perfect(r)!==perfect(all[i])).length;
    lines.push('| '+[j.id,j.task,j.mode,ok,count,n-count,money(usd),ok?money(usd/ok):'—',flips].join(' | ')+' |');
  }
  const misses=new Map();
  for(const r of graded)for(const label of r.misses||[])misses.set(label,(misses.get(label)||0)+1);
  lines.push('','Flips count perfect versus imperfect outcomes that changed between adjacent graded rounds. [Detailed scores](runs.csv) preserve original and rechecked results. Round files include synthetic source snapshots, provider status, public steps and review notes.','',
    '## Most frequent misses','',...[...misses].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([label,count])=>'- '+label+' · '+count),
    '','## Incomplete cells','',...rows.filter(r=>r.score==null||!r.total).map(r=>'- Round '+r.round+' · '+r.key+' · '+(r.error||r.trace.at(-1)?.status||r.reason)));
  if(n===5)lines.push('',...conclusions(rows,total));
  console.log('Graded',graded.length,'perfect',success.length,'mismatches',diff.length,'USD',total);
  fs.writeFileSync(path.join(dir,'README.md'),lines.join('\n')+'\n');
}
if(require.main===module){
  const round=Number(process.argv[2]);
  audit(round).then(()=>report(round)).catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={report};

function conclusions(rows,total){
  const supplemental=require('./results/refocus/nano-zdr-results.json');
  const {results,ledger}=supplemental;
  const uncertain=sum(rows,r=>r.trace.filter(t=>!Number.isFinite(t.cost)&&![400,404,429].includes(t.status)).length*plan.profiles[r.id].price.reserve);
  const known=total+ledger.spent-ledger.unconfirmed;
  const extra=results.map(r=>[r.round,r.task,r.mode,r.score,r.total,r.audit,r.elapsed,money(r.usd)].join(','));
  fs.writeFileSync(path.join(dir,'nano-zdr.csv'),['round,task,mode,score,total,audit,elapsed,usd',...extra].join('\n')+'\n');
  return ['## Supplement and receipts','',
    'Nano received HTTP 404 at the catalog price ceiling on all 30 main submissions. A [separate series](nano-zdr.json) quoted the [Mistral zero-data-retention route](https://openrouter.ai/api/v1/models/mistralai/mistral-5-nano/endpoints) and repeated all five rounds. It reached '+results.filter(perfect).length+'/'+results.length+' perfect submissions, with '+results.filter(r=>r.audit!==r.score).length+' replay discrepancies. [Scores](nano-zdr.csv) and [artifacts](nano-zdr-results.json) stay separate from the frozen comparison.','',
    'Across both series, confirmed charges total $'+money(known)+'. Four interrupted Qwen3 requests lacked final receipts. Holding $'+money(uncertain)+' for them at the full frozen request ceiling brings the combined accounting bound to $'+money(known+uncertain+ledger.unconfirmed)+' of $5. The exact interrupted charges are unknown.','',
    '## What failed','',
    '- Second Date was sensitive to whitespace. Many submissions ignored a blank line between guesses or treated the terminating newline as an extra guess. These are different contract decisions. The next prompt version separates them. The frozen grades stay unchanged.',
    '- One round-five Ministral 3B submission declared the same variable twice. The worker rejected it before running any check. Treat this ungraded cell as broken code. Four other ungraded cells timed out. The remaining 30 are Nano routing failures.',
    '- Qwen4 passed Stock Cart on both routes in all five rounds. The two-repair route solved five of five invoice tasks. Review then repair solved four. Nano passed all ten invoice and ten Stock Cart submissions in the supplement. This small experiment gives no reason to turn review on by default.',
    '- Below 35B, none of the four smaller models delivered a perfect Second Date in this sample. The short request budget, single task and ambiguous whitespace behavior limit that conclusion. These data do not measure workstation speed or the reliability of every project type.',
    '',
    '## Reproduce the contracts','',
    'Use the source at commit 0fdfe95 with the recorded presets. For a local replay, call verify from bench/refocus.js with a fresh bench/applet-browser.js instance, task ID and saved files. No model call is needed to regrade. The frozen scripts use an explicit campaign opt-in for paid requests. No output from these synthetic tests should be deployed without review.'
  ];
}
