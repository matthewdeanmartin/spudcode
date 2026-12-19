'use strict';
const fs=require('node:fs'),path=require('node:path');
const Applets=require('../../../ui/applets');
const {Session}=require('../../../src/spud/session');
const {settings}=require('../../../src/spud/guidance');
const {LocalModel}=require('../../../src/spud/model');
const {adapter,config}=require('../../../src/spud/router');
const {costOf,metadata}=require('../../../src/spud/metrics');
const {retryBusy,account}=require('../../provider');
const {open}=require('../../applet-browser');
const {contract,gradeSite}=require('./dom');
const {suites}=require('./catalog');

async function gradeFunction(task,files,execute,signal){
  const source=files['app.js'];
  const checks=[];
  for(const [i,[input,expected]] of task.cases.entries()){
    signal?.throwIfAborted();
    const check={name:i?'Hidden '+i:'Public example',input,expected,passed:false};
    checks.push(check);
    if(source===Applets.templates.web.starter){check.error='Starter unchanged';continue}
    if(checks.some(c=>c.error==='Worker timed out')){check.error='Skipped after worker timeout';continue}
    try{
      const [actual]=await execute({source,inputs:[input]},signal);
      check.passed=Applets.equal(actual,expected);
      if(!check.passed)check.error=Applets.mismatch(input,expected,actual,i).replace('Public example','Case');
    }catch(e){check.error=e.message.slice(0,400)}
  }
  return checks;
}

async function trial(task,model,browser,{signal,budgetMs,sink,editingMode='tools',profile}={}){
  if(!['tools','whole-files'].includes(editingMode))throw Error('Unknown editing mode');
  signal?.throwIfAborted();
  const site=!!task.journey,target=site?'site':'web',kind=site?'website':'custom';
  const spec=site?undefined:{prompt:task.prompt,examples:[task.cases[0]]};
  const app=Applets.create(kind,target,undefined,spec);
  const initial=app.project.snapshot(),events=[];
  const page=site?null:await browser.create('web');
  const passed=new Set();
  try{
    const execute=site?async({files,actions},signal)=>{
      if(actions){
        let result;
        await browser.website(files,signal,async(frame,errors)=>{
          result=await frame.evaluate(require('../../../src/spud/site-probe'),actions);
          if(errors.length)result={ok:false,text:errors[0]+'\n'+result.text};
        });
        return result;
      }
      const checks=await gradeSite(browser,task,files,signal,true);
      const errors=checks.filter(c=>!c.passed).map(c=>(passed.has(c.name)?'Previously passed. ':'')+c.name+' — '+c.error);
      for(const c of checks)if(c.passed)passed.add(c.name);
      return errors.length?{ok:false,text:errors.join('\n').slice(0,1200)}:
        {ok:true,text:'Three files, controls, layout and both public examples passed.'};
    }:page.execute;
    const tools=Applets.toolbox(app,execute,false);
    if(site){
      tools.checkOnSave=()=>Object.keys(initial).every(name=>app.project.read(name)!==initial[name]);
      tools.brief='Build a working website using only local files. '+contract+
        '\nOnce you change all three files, each save checks the layout, controls and both examples in a browser. Passing ends the task. Fix any errors. You can also call run_tests at any time.';
    }
    if(site)tools.fileBrief='Build a working website using only local files. '+contract;
    const prompt=editingMode==='whole-files'?task.prompt+'\n\n'+(site?'Return index.html, style.css and app.js.':'Return app.js with function main(data).'):site?task.prompt+'\n\nSave index.html, style.css and app.js with write_file.':
      'Call write_file to save function main(data) in app.js. Then call run_tests.';
    const session=new Session({model,tools,temporary:true,inspect:true,budgetMs:budgetMs??(site?300000:150000),
      maxTurns:site?18:10,maxTools:site?32:18,tuning:{...settings(),sampling:{temperature:0.2}},
      sink:event=>{events.push(event);sink?.(event)}});
    session.options={editingMode};
    if(profile)require('../../../src/spud/tuning').apply(session,{...profile,shell:'tools',editingMode});
    const started=Date.now(),offset=model.trace?.length;
    const cancel=()=>session.cancel();
    signal?.throwIfAborted();
    signal?.addEventListener('abort',cancel,{once:true});
    const result=await session.run(prompt).finally(()=>signal?.removeEventListener('abort',cancel));
    signal?.throwIfAborted();
    const elapsedMs=Date.now()-started,files=app.project.snapshot();
    const checks=site?await gradeSite(browser,task,files,signal):await gradeFunction(task,files,page.execute,signal);
    const score=checks.filter(c=>c.passed).length,trace=model.trace?.slice(offset);
    const runtime={target,task:kind,shell:'tools',spec};
    return account({schemaVersion:2,app:'office-'+task.id,officeTask:task.id,level:task.level,
      mode:'applet',shell:'tools',task:kind,target,model:model.id,provider:model.provider||'local',
      checkpoint:{...require('../../../src/spud/schema').capture(session),environment:'browser',runtime},
      started,elapsedMs,seconds:session.budgetMs/1000,tuning:session.tuning,adaptive:session.adaptive,
      teaching:false,prompt,initial,files,events,trace,cost:costOf(trace),toolCalls:result.calls,
      editingMode,stopReason:result.reason,rubric:(site?'office-dom-v4':'office-functions-v1')+(editingMode==='whole-files'?'-whole':''),
      score,details:{checks,summary:score+'/9'}});
  }finally{await page?.close()}
}

async function main(){
  const [suite,endpoint,id,...ids]=process.argv.slice(2);
  if(suite==='list'){
    for(const [key,tasks] of Object.entries(suites))for(const t of tasks)console.log(key,t.level,t.id,t.prompt);
    return;
  }
  if(!Object.hasOwn(suites,suite)||!id)throw Error('Choose functions or sites, endpoint and model. Use list to preview.');
  const jobs=suites[suite].filter(t=>!ids.length||ids.includes(t.id));
  if(ids.length&&ids.length!==jobs.length)throw Error('Unknown or duplicate task ID');
  const cloud=endpoint==='openrouter';
  const {key,disabled}=cloud?config():{};
  if(cloud&&(disabled||!key))throw Error('OpenRouter credentials required outside CI');
  const model=cloud?retryBusy(adapter(id,key)):new LocalModel(endpoint,id);
  await model.connect(AbortSignal.timeout(5000));
  const root=path.resolve(__dirname,'../../../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  const dir=fs.mkdtempSync(path.join(root,'spud-applets-office-'+suite+'-'));
  const meta=metadata(),campaign='Office '+suite+' · '+path.basename(dir).slice(-6);
  console.log(campaign,dir);
  const browser=await open();
  try{
    for(const task of jobs){
      const row=await trial(task,model,browser,{editingMode:process.env.SPUD_EDITING_MODE});
      const json=JSON.stringify({...meta,...row,campaign});
      if(key&&json.includes(key))throw Error('Credential in recording');
      fs.writeFileSync(path.join(dir,task.id+'.json'),json,{flag:'wx',mode:0o600});
      console.log(task.id,row.score,row.stopReason,row.toolCalls);
      if(row.stopReason==='error')throw Error(row.events.find(e=>e.kind==='error')?.text||'Session failed');
    }
  }finally{await browser.close()}
}
async function single(task,model,sink,options){
  const browser=await open();
  try{return await trial(task,model,browser,{...options,sink})}
  finally{await browser.close()}
}
module.exports={suites,trial,single,gradeFunction};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
