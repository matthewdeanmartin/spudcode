'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {singleFile,extract} = require('../src/governor/single_file');
const {worker,request,localPort} = require('./run');
const {selectTargets} = require('./openrouter');
const {generator} = require('./completion');

function readTask(file,profile) {
  const data=fs.readFileSync(file,'utf8');
  const task=file.endsWith('.toml') ? require('smol-toml').parse(data) : JSON.parse(data);
  return require('../bench/python-contract').fromJSON(task,profile);
}

const PASS_MS=766000;

async function run({model,provider,key,task,grade,mode,save,port,managed,budgetMs=PASS_MS}) {
  const trace = [];
  budgetMs=Math.min(PASS_MS,budgetMs);
  const generate=generator({model,provider,key,port,trace});
  const start = performance.now();
  const record = {model,provider,trace,task,budgetMs,startedAt:new Date().toISOString()};
  if (managed) record.environment=managed;
  async function execute(input,signal) {
    if (managed) {
      const runs=await managed.execute(input,signal);
      if (!input.dag && input.compile && input.inputs?.length) {
        const {check}=require('../src/managed/checks');
        managed.metrics.at(-1).checks=input.order.map((index,i)=>
          check(managed.profile.checks[index],input.source,runs.diagnostic ? runs : runs[i],task.examples[index].expected));
      }
      return runs;
    }
    return worker(null,model,'play',input,undefined,signal);
  }
  const report = await singleFile({task,generate,execute,mode,budgetMs,save:value=>save({...record,...value})});
  Object.assign(record,report);
  // Freeze selection before any hidden tests. Grade each distinct version once.
  const seen = new Set();
  for (const [i,item] of report.attempts.entries()) {
    const event=trace[i];
    if (event && item.source) {
      event.sourceBytes=Buffer.byteLength(item.source);
      if (item.source===item.reply.content && event.nonReasoningTokens!=null)
        event.sourceTokens=event.nonReasoningTokens;
    }
    // Only score partial visible code as a separate diagnostic after
    // selection. Never accept it, complete it, or send it for repair.
    if (!item.source && ['length','deadline'].includes(item.reply?.finish) &&
        item.reply.content && !(i && report.attempts[0].check?.local)) {
      let partial;
      try { partial=extract({finish:'stop',content:item.reply.content},task.tags,true); }
      catch { item.partialStatus='unextractable'; }
      if (partial && !task.looksLikeProse?.(partial)) {
        try {item.partialGrade=await grade(partial,execute);}
        catch {item.partialStatus='grading_error';}
      }
    }
    if (!item.source || seen.has(item.hash)) continue;
    seen.add(item.hash);
    const t = performance.now();
    try {item.grade = await grade(item.source,execute);}
    catch (error) {item.gradingError=error.message;}
    item.gradeMs = Math.round(performance.now()-t);
  }
  const final=report.attempts[report.selected];
  record.outcome={score:final?.grade?.score??null,delivered:!!final?.grade,
    stop:report.failedAttempt ? trace.at(-1)?.error || (trace.at(-1)?.finish==='length' ?
      trace.at(-1).stopCause : report.reason) : report.reason};
  record.wallMs=Math.round(performance.now()-start);
  save(record);
  return record;
}

async function main() {
  const [mode,...ids] = process.argv.slice(2);
  if (!['draft','guided','guided-diff','steered','dag'].includes(mode) || !ids.length) throw new Error('Specify a controller and --local, --ten or model IDs');
  const manifest = ids[0]==='--managed' ? fs.readFileSync(ids.splice(0,2)[1],'utf8') : undefined;
  const custom = ids[0]==='--task';
  const profile = manifest===undefined ? undefined :
    require('../src/managed/profiles').resolve(manifest,custom?undefined:'python');
  if (mode==='dag' && !profile) throw new Error('DAG requires a managed profile');
  if (custom) ids.shift();
  const {task,grade} = custom
    ? readTask(ids.shift(),profile)
    : require('../bench/second-date-contract');
  if (!ids.length) throw new Error('Specify --local, --ten or model IDs');
  if (profile && (task.filename!==profile.entry || profile.checks.length!==task.examples.length))
    throw new Error('Manifest entry or checks do not match task');
  const key = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  let port,selected;
  if (ids.length===1 && ids[0]==='--local') {
    port = localPort(process.env.SMALLCODE_BASE_URL);
    const {status,body} = await request(port,undefined,AbortSignal.timeout(10000));
    if (status!==200 || body.data?.length!==1 || !body.data[0].id) throw new Error('Expected one local model');
    selected = [[body.data[0].id,'local']];
  } else {
    if (!key) throw new Error('Set OPENROUTER_API_KEY');
    selected = selectTargets(ids);
  }
  const root = path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  const dir = fs.mkdtempSync(path.join(root,'paired-'));
  console.log(dir);
  for (const [model,provider] of selected) {
    const file = path.join(dir,port?'local.json':model.split('/')[1]+'.json');
    const save = record=>{
      fs.writeFileSync(file+'.tmp',JSON.stringify(record,null,2));
      fs.renameSync(file+'.tmp',file);
    };
    console.log('Starting',model);
    const managed = profile && await require('./managed').prepare(manifest);
    const job = managed ? {...task,brief:managed.brief,profile:profile.profile,ids:profile.checks} : task;
    if (task.examples[0].unit) {
      if (mode!=='dag') throw new Error('Unit tasks require dag mode');
      job.brief=job.brief.replace('stdin → stdout','module');
    }
    const r = await run({model,provider,key,task:job,grade,mode,save,port,managed});
    const initial = r.attempts[0]?.grade?.score ?? 'missing';
    const final = r.outcome.score ?? 'missing';
    console.log(model,initial,'->',final,r.outcome.stop,r.trace.length,'requests',r.wallMs,'ms');
    if (r.failedAttempt || r.attempts.some(a=>a.gradingError)) process.exitCode=1;
    if (r.trace.some(e=>[401,402,403].includes(e.status))) break;
  }
}
module.exports = {run,readTask,PASS_MS};
if (require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
