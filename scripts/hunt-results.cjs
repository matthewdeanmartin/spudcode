'use strict';
// One initial cohort and explicit provider retries. Only counters, grades,
// controlled labels and known model identifiers leave the private archive.
const fs=require('node:fs'),path=require('node:path');
const {definitions,fixture,grade,corrected}=require('../bench/hunt');
const {evidence}=require('../src/spud/hunt-metrics');
const {costOf}=require('../src/spud/metrics');
const models=require('../bench/results/capability-v1.json').map(r=>r.model);
const stops=['answered','stalled','failed_check','tool_budget','turn_budget','deadline','truncated','missing','empty','tools_disabled','no_answer'];
function snapshot(dirs,revision,variant='a'){
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected a benchmark commit');
  const records=new Map();
  const {questions,files}=fixture(variant);
  for(const dir of dirs)for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){
    const r=corrected(JSON.parse(fs.readFileSync(path.resolve(dir,file),'utf8')));
    const {model,app}=r;
    if(!models.includes(model)||!Object.hasOwn(definitions,app)||r.shell!==definitions[app]||
        r.mode!=='hunt'||r.provider!=='openrouter'||r.rubric!=='hunt-v1-'+variant||
        JSON.stringify(r.initial)!==JSON.stringify(files))throw Error('Unexpected recording '+file);
    const key=model+' '+app;
    const prior=records.get(key);
    if(prior&&prior.stopReason!=='error')throw Error('Already graded '+key);
    records.set(key,r);
  }
  const rows=[];
  for(const model of models)for(const app of Object.keys(definitions)){
    const r=records.get(model+' '+app);
    if(!r)throw Error('Missing '+model+' '+app);
    if(r.stopReason==='error')continue; // unavailable provider, absent from denominator
    const {score,elapsedMs,toolCalls,stopReason}=r;
    const answer=r.events.findLast(e=>e.kind==='answer')?.text||'';
    const result=grade(questions,stopReason==='truncated'?'':answer);
    const hunt=evidence(r);
    const cost=costOf(r.trace);
    if(!stops.includes(stopReason)||!Number.isSafeInteger(toolCalls)||toolCalls<0||
        !Number.isSafeInteger(elapsedMs)||elapsedMs<0||cost!=null&&(!Number.isFinite(cost)||cost<0)||
        !Object.values(hunt).every(x=>x===null||typeof x==='boolean'||Number.isSafeInteger(x)&&x>=0||Array.isArray(x)&&x.every(y=>typeof y==='boolean'))||
        JSON.stringify(r.details.checks)!==JSON.stringify(result.checks)||
        score!==result.checks.filter(c=>c.passed).length)throw Error('Check grade and counters '+model+' '+app);
    rows.push({model,app,provider:'openrouter',revision,rubric:'hunt-v1-'+variant,score,elapsedMs,toolCalls,stopReason,cost,hunt});
  }
  return rows;
}
if(require.main===module){
  const paired=process.argv[2]==='--pair';
  const split=process.argv.indexOf('--b');
  if(paired&&split<5)throw Error('Pass --pair REV DIR_A ... --b DIR_B ...');
  const rows=paired?[...snapshot(process.argv.slice(4,split),process.argv[3]),...snapshot(process.argv.slice(split+1),process.argv[3],'b')]:snapshot(process.argv.slice(3),process.argv[2]);
  fs.writeFileSync(path.resolve(__dirname,paired?'../bench/results/spud-s58-hunt.json':'../bench/results/spud-s53-hunt.json'),JSON.stringify(rows,null,2)+'\n');
  console.log(rows.length+' graded attempts');
}
module.exports={snapshot};
