'use strict';
// Explicit offline publication. Never copy free text, paths or prompts from a session.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {redact}=require('./public-traces.cjs');
const {filesFor}=require('../src/spud/catalog');
const models=require('../bench/results/capability-v1.json').map(r=>r.model);
const titles={password:'Password generator',reader:'CLI reader'};
const apps=Object.keys(titles);
const build='396c2a4a348289a6acb96122020ff054d1134ae7';
const stops=['stalled','deadline','turn_budget','tool_budget','answered','failed_check','error','empty','truncated','missing'];
async function labels(){
  // Ask each grader for its own labels using empty responses, without running any code.
  const fake=async()=>({status:1,stdout:''});
  const cli=require('../bench/cli');
  const tests=await Promise.all(apps.map(app=>cli.grade(app,{},fake,undefined,false,'v1')));
  return Object.fromEntries(apps.map((app,i)=>[app,tests[i].checks.map(c=>c.name)]));
}
function project(r,app,model,names){
  assert.equal(r.model,model);
  assert.equal(r.app,app);
  assert.equal(r.provider,'openrouter');
  assert.equal(r.mode,'template');
  assert.equal(r.teaching,false);
  const seed=filesFor('python-cli');
  assert.deepEqual(r.initial,seed);
  const {elapsedMs,toolCalls,score,stopReason}=r;
  assert.ok(stops.includes(stopReason));
  assert.ok([elapsedMs,toolCalls].every(x=>Number.isSafeInteger(x)&&x>=0));
  const events=redact(r.events);
  assert.ok(events.every(e=>Number.isFinite(e.at)));
  let passed;
  if(score!==null){
    assert.equal(names.length,9);
    assert.deepEqual(r.details.checks.map(c=>c.name),names);
    passed=r.details.checks.map(c=>!!c.passed);
    assert.equal(score,passed.filter(Boolean).length);
  }
  const cost=r.trace.reduce((n,t)=>n+(Number.isFinite(t.cost)?t.cost:0),0);
  const providerError=r.events.some(e=>e.kind==='error'&&/OpenRouter/.test(e.text));
  const test='tests/test_cli.py';
  const graniteMs=r.events.at(-1)?.granite?.ms;
  return {id:'suite-'+app+'-'+models.indexOf(model),tag:'spud-s42',build,app,model,mode:'Adaptive',status:'recorded',
    elapsedMs,toolCalls,score,passed,checkNames:names,stopReason,cost,providerError,
    graniteMs:Number.isFinite(graniteMs)?graniteMs:undefined,testChanged:r.files[test]!==seed[test],
    skipped:r.events.filter(e=>e.kind==='skipped').length,events};
}
function submissions(dirs){
  const runs=[];
  for(const app of apps)for(const model of models){
    const name=model.replace('/','-')+'.json';
    const files=dirs.flatMap(dir=>[name,app+'-'+name].map(f=>path.join(dir,f)))
      .filter(f=>fs.existsSync(f)&&JSON.parse(fs.readFileSync(f,'utf8')).app===app);
    assert.equal(files.length,1,'Expected one '+app+' run for '+model);
    const [file]=files;
    runs.push({app,model,run:JSON.parse(fs.readFileSync(file,'utf8'))});
  }
  return runs;
}
async function compile(...dirs){
  const keys=await labels();
  const rows=submissions(dirs).map(({app,model,run})=>project(run,app,model,keys[app]));
  return {keys,rows};
}
const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]||0),0);
function report({keys,rows}){
  const {stats}=require('../ui/analytics');
  const {published}=require('../src/spud/metrics');
  const history=published(['runs','template-runs','skill-runs','tdd-runs'].flatMap(n=>require('../ui/'+n+'.json')));
  const table=['# Python CLI pilot · spud-s42','',
    'Ten models each got one OpenRouter attempt per challenge. We used guided neutral starters, adaptive tool batching, automatic skill injection off and up to four concurrent workers. Each attempt allowed 24 turns, 48 tools and 766 seconds. Both challenges use the Python CLI starter with pytest. The earlier totals pool six historical conditions per task. They are context for the pilot and do not contribute to its score. Password checks measure output and policy compliance. A perfect score cannot certify randomness or security.','',
    'Each task is worth nine checks. A dash means no submission and contributes zero. Time covers the session including tools, excluding setup and private grading. Median time includes early stops. Reported charges may omit interrupted requests. Provider routing and sampling vary. This is one observation per cell.','',
    '| Model | Password | Reader | Total / 18 | Perfect | Median seconds | Reported USD | Earlier Date / 54 | Earlier Kiosk / 54 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|'];
  const byModel=models.map(m=>rows.filter(r=>r.model===m)).sort((a,b)=>sum(b,'score')-sum(a,'score')||stats(a).time-stats(b).time);
  const line=items=>table.push('| '+items.join(' | ')+' |');
  for(const group of byModel){
    const s=stats(group);
    line([group[0].model,...group.map(r=>r.score??'—'),s.points,s.perfect,(s.time/1000).toFixed(1),sum(group,'cost').toFixed(5),
      ...['dating','kiosk'].map(app=>sum(history.filter(r=>r.app===app&&r.model===group[0].model),'score'))]);
  }
  table.push('','| Challenge | Checks / 90 | Perfect | Missing | Median seconds | Provider errors | Deadlines |',
    '|---|---:|---:|---:|---:|---:|---:|');
  for(const app of apps){
    const group=rows.filter(r=>r.app===app),s=stats(group);
    line([titles[app],s.points,s.perfect,10-s.submitted,(s.time/1000).toFixed(1),sum(group,'providerError'),s.deadlines]);
  }
  const total=stats(rows);
  table.push('',total.points+'/180 checks across '+total.submitted+' submissions. '+total.perfect+' perfect scores. $'+sum(rows,'cost').toFixed(5)+' reported.','',
    '## Session time and exit reason','',
    '| Model | Password | Reader |','|---|---|---|');
  for(const group of byModel)line([group[0].model,...group.map(r=>(r.elapsedMs/1000).toFixed(1)+'s · '+r.stopReason+(r.providerError?' (provider error)':''))]);
  table.push('','## Checks passed by task','');
  for(const app of apps){
    const n=rows.filter(r=>r.app===app&&r.score!=null).length;
    table.push('### '+titles[app],'','| Check | All attempts | Submitted programs |','|---|---:|---:|');
    keys[app].forEach((name,i)=>{
      const count=rows.filter(r=>r.app===app&&r.passed?.[i]).length;
      line([name,count+' / 10',count+' / '+n]);
    });
    table.push('');
  }
  table.push('[Pilot findings and grader reliability](spud-s42-review.md)','','Run node bench/router.js --password --template --all and node bench/router.js --reader --template --all at spud-s42 with Docker and OpenRouter configured. To reproduce this report from the private run directory use node scripts/suite-results.cjs DIRECTORIES at spud-s43. Only the [sanitized replays](../../ui/suite-runs.json) ship with the app.','');
  return table.join('\n');
}
if(require.main===module)compile(...process.argv.slice(2)).then(data=>{
  const md=report(data);
  fs.writeFileSync('ui/suite-runs.json',JSON.stringify(data.rows)+'\n');
  fs.writeFileSync('bench/results/spud-s42.md',md);
});
module.exports={submissions,compile,project,labels,report};
