'use strict';
const fs=require('node:fs'),path=require('node:path');
const {adapter,config}=require('../src/spud/router');
const {retryBusy,account}=require('./provider');
const {Session}=require('../src/spud/session');
const Applets=require('../ui/applets');
const {grade}=require('./applet-grader');
const {models}=require('./double-potato.json');
const limits={budgetMs:150000,maxTurns:8,maxTools:16};
const root=path.resolve(__dirname,'../.smallcode/benchmarks');
function plan(ids=models){
  if(ids.some(id=>!models.includes(id)||/haiku|luna/i.test(id)))throw Error('Choose a non-control candidate');
  const jobs=[];
  for(const {task,target} of Applets.catalog){
    if(!['meeting','dating','kiosk','reader','password'].includes(task)||['docker','wasm'].includes(target))continue;
    for(const pass of [0,1])ids.forEach((id,i)=>jobs.push({task,target,id,shell:(i+pass)%2?'bash':'tools'}));
  }
  return jobs;
}
async function run({task,target,id,shell},model,execute,sink=()=>{},options={}){
  const flow=require('./browser-workflow'),{strategy}=flow.select(options.workflow);
  const app=Applets.create(task,target,options.initial),initial=app.project.snapshot(),events=[];
  const probes=shell==='probes',inspect=['ui','vision'].includes(shell);
  if(inspect&&target!=='page')throw Error('Choose Meeting form for layout inspection');
  if(probes&&target==='docker')throw Error('Interpreter probes are for browser projects');
  const dispatch=probes?(job,signal)=>execute({...job,snippets:true},signal):execute;
  const tools=Applets.toolbox(app,dispatch,shell==='bash'||probes,probes,{inspect,vision:shell==='vision',agentScripts:strategy==='agent-scripts'&&'js'});
  const emit=e=>{events.push(e);sink(e)};
  const started=Date.now(),session=new Session({...limits,...options,strategy,model,tools,inspect:true,record:true,sink:emit});
  const tuning=require('../src/spud/tuning');
  const p=options.profile===undefined?new tuning.Presets().recommend(id,model.provider||'local',model.endpoint,target):options.profile;
  if(p)tuning.apply(session,{...p,shell:'tools',editingMode:'tools'});
  const cancel=()=>session.cancel();
  options.signal?.throwIfAborted();
  options.signal?.addEventListener('abort',cancel,{once:true});
  const saves=require('./save-grades').watch({session,app,emit,update:options.update,
    grade:(files,signal)=>grade(task,inputs=>execute({source:files[app.entry],files,inputs},signal))});
  let result;
  const prompt=require('./public-brief').brief(app)+(options.repairNote||'');
  try{result=await flow.implement({workflow:options.workflow,session,model,tools,app,prompt,signal:options.signal,execute:dispatch,emit})}
  finally{options.signal?.removeEventListener('abort',cancel)}
  options.signal?.throwIfAborted();
  const files=app.project.snapshot(),source=files[app.entry];
  let checks=[],failure;
  try{checks=await grade(task,inputs=>execute({source,files,inputs},options.signal))}
  catch(e){failure=e.message.slice(-500)}
  const score=!options.initial&&source===initial[app.entry]?0:checks.filter(c=>c.passed).length;
  return account({schemaVersion:2,checkpoint:{...require('../src/spud/schema').capture(session),environment:target==='docker'?'docker':'browser',runtime:{target,task,shell}},app:task+'-'+target,task,target,model:id,mode:'applet',provider:model.provider||'local',shell,events,
    trace:model.trace,tuning:session.tuning,started,seconds:session.budgetMs/1000,elapsedMs:Date.now()-started,initial,files,prompt,promptVersion:require('./public-brief').version,
    toolsOffered:tools.schemas.map(s=>s.function.name),toolCalls:result.calls,stopReason:result.reason,
    rubric:target==='page'?'applet-form-v2':'applet-v1',score,best:saves.finish(score),details:{checks,failure,summary:failure||score+'/9'}});
}
async function single(def,client,sink,{shell,signal,budgetMs,profile,workflow,initial,repairNote,update}){
  const job={...def,id:client.id,shell};
  if(['docker','wasm'].includes(def.target))throw Error('Retired benchmark target');
  const browser=await require('./applet-browser').open();
  try{
    const page=await browser?.create(def.target);
    const result=await run(job,client,page.execute,sink,{signal,budgetMs,profile,workflow,initial,repairNote,update});
    return {...result,runtime:page?.metrics};
  }finally{await browser?.close()}
}
async function campaign(group){
  const {key,disabled}=config();
  if(disabled||!key)throw Error('Requires a configured local OpenRouter account outside CI');
  const jobs=plan().filter(j=>j.target===group);
  if(!jobs.length)throw Error('Choose web, page or python');
  fs.mkdirSync(root,{recursive:true});
  const dir=fs.mkdtempSync(path.join(root,'spud-applets-'+group+'-'));
  const metadata=require('../src/spud/metrics').metadata();
  console.log(dir);
  const browser=await require('./applet-browser').open();
  async function consume(){
    while(jobs.length){
      const job=jobs.shift();
      const {id,task,shell}=job;
      const client=retryBusy(adapter(id,key));
      let page;
      try{
        if(browser)page=await browser.create(group);
        const row=await run(job,client,page.execute);
        Object.assign(row,metadata,{campaign:'Browser applet trials',runtime:page?.metrics});
        const json=JSON.stringify(row);
        if(json.includes(key))throw Error('Credential in output');
        fs.writeFileSync(path.join(dir,task+'-'+shell+'-'+id.replace('/','-')+'.json'),json,{flag:'wx',mode:0o600});
        console.log(task,shell,id,row.score,row.stopReason,row.details.failure?.slice(0,60)||'');
      }catch(e){console.error(task,shell,id,e.name,e.message.slice(0,160));process.exitCode=1}
      finally{await page?.close()}
    }
  }
  try{await Promise.all(Array.from({length:6},consume))}
  finally{await browser?.close()}
}
module.exports={plan,run,single,campaign};
if(require.main===module)campaign(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1});
