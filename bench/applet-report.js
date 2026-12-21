'use strict';
const fs=require('node:fs'),path=require('node:path');
const {catalog}=require('../ui/applets');
const {files,read,infrastructure}=require('./applet-review');
const {plan}=require('./applets');
const {models}=require('./double-potato.json');
const {costOf}=require('../src/spud/metrics');
const sum=(rows,f)=>rows.reduce((s,r)=>s+f(r),0);
const total=rows=>sum(rows,r=>r.score);
const count=(rows,f)=>rows.filter(f).length;
const key=r=>[r.model,r.app,r.shell].join('|');
const median=values=>{
  const a=values.filter(Number.isFinite).sort((a,b)=>a-b);
  return a.length?(a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2:null;
};
function summarize(r){
  const assets=r.runtime?.filter(x=>x?.decoded>0);
  const runtime=assets?.filter(x=>r.target==='python'?x.decoded>5000000:r.target==='wasm'&&x.decoded<1000000);
  const problem=infrastructure(r.details?.failure);
  return {model:r.model,app:r.app,shell:r.shell,score:problem||r.providerError?null:r.score,
    prior:r.originalScore,stop:r.stopReason,failedToExecute:!!r.details?.failure,unavailable:problem||!!r.providerError,
    calls:r.toolCalls,bash:count(r.events,e=>e.kind==='tool'&&e.name==='bash'),
    missing:count(r.events,e=>e.kind==='tool'&&e.name==='bash'&&e.exit===127),
    missingInterpreter:count(r.events,e=>e.kind==='tool'&&e.name==='bash'&&e.exit===127&&/node|python/i.test(e.text)),
    elapsedMs:r.elapsedMs,usd:costOf(r.trace),requests:r.trace.length,priced:count(r.trace,t=>Number.isFinite(t.cost)),
    runtimeMs:median(runtime?.map(x=>x.ms)||[]),assetBytes:median(runtime?.map(x=>x.decoded)||[])};
}
function paired(rows){
  const indexed=new Map(rows.map(r=>[key(r),r]));
  const pairs=rows.filter(r=>r.shell==='bash').map(b=>[indexed.get(key({...b,shell:'tools'})),b])
    .filter(pair=>pair.every(r=>Number.isFinite(r?.score)));
  const wins=count(pairs,([a,b])=>b.score>a.score),losses=count(pairs,([a,b])=>b.score<a.score);
  return {n:pairs.length,wins,losses,ties:pairs.length-wins-losses,
    tools:sum(pairs,p=>p[0].score),bash:sum(pairs,p=>p[1].score),used:count(pairs,p=>p[1].bash>0)};
}
function collect(dirs){
  const expected=new Set(plan().map(({id,task,target,shell})=>key({model:id,app:task+'-'+target,shell})));
  const rows=files(dirs).map(file=>{
    const r=read(file);
    if(!expected.delete(key(r)))throw Error('Duplicate or unexpected trial '+key(r));
    return summarize(r);
  });
  if(expected.size)throw Error('Missing '+expected.size+' trials');
  return rows.sort((a,b)=>key(a).localeCompare(key(b)));
}
function report(rows){
  const all=paired(rows),scored=rows.filter(r=>r.score!=null);
  const page=rows.filter(r=>r.app==='meeting-page');
  const browser=rows.filter(r=>r.app!=='meeting-docker'),tab=paired(browser);
  const perfect=app=>count(rows,r=>r.app===app&&r.score===9);
  const replays=rows.filter(r=>r.prior!=null&&r.app!=='meeting-page');
  const lines=['# Browser projects · Paired shell trials','',
    'OpenRouter · '+models.length+' Double Potato candidates · '+rows.length+' attempts · $'+sum(rows,r=>r.usd||0).toFixed(4)+' reported for '+sum(rows,r=>r.priced)+' of '+sum(rows,r=>r.requests)+' recorded requests.',
    '','Each pairing compares file tools and public examples with the same tools plus Bash. Across '+all.n+' complete pairs, offering Bash raised the score in '+all.wins+', lowered it in '+all.losses+' and tied in '+all.ties+'. Models actually called Bash in '+all.used+' of those pairs. A tie can mean two perfect solutions or two failures.',
    '','## Choosing a starting point','',
    'For a calculator, start with JavaScript and the supplied controls. The JavaScript function passed every case in '+perfect('meeting-web')+' attempts. Asking the agent to deliver the HTML form and CSS as well yielded '+perfect('meeting-page')+' perfect attempts. Each track had '+page.length+' attempts. For other tasks, compare the specific rows below. The kiosk in particular did better with Python.',
    '',
    'Keep Bash optional. On browser projects alone, file tools scored '+tab.tools+' of '+tab.n*9+' points and adding Bash scored '+tab.bash+'. Of '+sum(browser,r=>r.bash)+' browser Bash calls, '+sum(browser,r=>r.missing)+' returned exit 127 and '+sum(browser,r=>r.missingInterpreter)+' of those diagnostics mentioned Node or Python. The editor now supports limited interpreter commands. This experiment did not test that change.',
    '','## Results by project','',
    'Points are summed over matched attempts, nine per model per condition. Wins and losses refer to offering Bash. Perfect counts both conditions.','',
    '| Challenge and target | Pairs | Tools | + Bash | Wins | Ties | Losses | Used Bash | Perfect |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'];
  for(const c of catalog.filter(c=>['meeting','dating','kiosk','reader','password'].includes(c.task))){
    const group=rows.filter(r=>r.app===c.id),p=paired(group);
    lines.push('| '+[c.title,p.n,p.tools,p.bash,p.wins,p.ties,p.losses,p.used,count(group,r=>r.score===9)].join(' | ')+' |');
  }
  lines.push('| Total | '+[all.n,all.tools,all.bash,all.wins,all.ties,all.losses,all.used,count(scored,r=>r.score===9)].join(' | ')+' |',
    '','## Results by model','',
    'The five calculator targets get five votes. Use the [individual results](applet-trials.json) for a specific workload. The [previous Docker series](double-potato.md) used different entry points and budgets. Those scores are excluded here.','',
    '| Model | Pairs | Tools | + Bash | Perfect | Bash used | Deadlines | USD |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  const groups=models.map(model=>{const group=rows.filter(r=>r.model===model);return {model,group,...paired(group)}});
  for(const g of groups.sort((a,b)=>b.bash+b.tools-a.bash-a.tools)){
    lines.push('| '+[g.model,g.n,g.tools,g.bash,count(g.group,r=>r.score===9),g.used,count(g.group,r=>r.stop==='deadline'),sum(g.group,r=>r.usd||0).toFixed(4)].join(' | ')+' |');
  }
  lines.push('','## Method and limitations','',
    '- Each trial used the SpudCode Session harness with a fresh starter, eight model turns, sixteen tool calls and 150 seconds. Alternating model positions reversed which arm came first. One trial per arm, without fixed sampling seeds. Treat differences as exploratory.',
    '- The original Docker CLI and kiosk tasks became functions of JSON or text. Second Date retained its transcript grader. The reader uses explicit bookmark state, the kiosk uses post arrays and the password task checks policy and variation. The JavaScript function track grades logic alone. The meeting form also requires styled markup, labeled controls and a working submission through the supplied event handler.',
    '- Browser code ran in local Chrome workers. Browser Bash offered virtual file utilities, without Python or Node executables. Docker used its installed shell. Only file tools saved edits. Scores compare the entire offered menu, including the extra prompt text.',
    '- The grader saw the final files after the session, including '+count(rows,r=>r.stop==='deadline')+' deadlines. Missing submissions and broken code score zero. '+(rows.length-scored.length)+' unavailable attempts are excluded from paired scores. Provider charges may be incomplete for interrupted requests.',
    '- The original form check required an output inside the form. A local replay accepted a separate output and submit inputs. '+count(page,r=>r.prior!=null&&r.prior!==r.score)+' form scores changed. The model saw the original diagnostics. Regrading cannot restore its spent turns.',
    '- Local replay also checked '+replays.length+' submissions after browser interruptions or Python worker timeouts. This changed the grade for '+count(replays,r=>r.prior!==r.score)+' of them. The JSON retains each original score as `prior` when reviewed.',
    '- The raw traces and generated files remain private. The [campaign driver](../applets.js), [grader](../applet-grader.js) and [project contracts](../../ui/applets.js) describe the experiment.',
    '','## Runtime observations','',
    'Each observation is a median of per-attempt medians for successful runtime loads. These include initialization and app work under concurrent benchmark load. Decoded asset bytes measure resources loaded by the worker. They cannot tell us total RAM or network traffic.','',
    '| Runtime | Attempts with timing | Median worker ms | Decoded asset bytes |','| --- | ---: | ---: | ---: |');
  for(const target of ['wasm','python']){
    const group=rows.filter(r=>r.app.endsWith('-'+target)&&r.runtimeMs!=null);
    lines.push('| '+[target==='python'?'Pyodide':'WABT',group.length,median(group.map(r=>r.runtimeMs)),median(group.map(r=>r.assetBytes))].join(' | ')+' |');
  }
  return lines.join('\n')+'\n';
}
module.exports={paired,summarize,collect,report};
if(require.main===module){
  const rows=collect(process.argv.slice(2));
  fs.writeFileSync(path.join(__dirname,'results/applet-trials.json'),'[\n'+rows.map(r=>'  '+JSON.stringify(r)).join(',\n')+'\n]\n');
  fs.writeFileSync(path.join(__dirname,'results/applet-trials.md'),report(rows));
}
