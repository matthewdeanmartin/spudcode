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

async function trial(task,model,browser,{condition='baseline',workflow,repairNote,shell='tools',initial:existing,maxTurns,signal,budgetMs,sink,update,editingMode,profile,assistance,routeHelp=assistance===undefined,invariants=routeHelp,forkHelp=assistance===undefined}={}){

  signal?.throwIfAborted();
  const data=!!task.data,site=data||!!task.journey,target=site?'site':'web',kind=data?'data':site?'website':'custom';
  const gradePage=['lot-desk','lot-returns'].includes(task.id)?require('./lot-desk').grade:data?require('./data-grade').gradeData:gradeSite;
  const spec=site?undefined:{prompt:task.prompt,examples:[task.cases[0]]};
  if(profile===undefined&&model.id)profile=new (require('../../../src/spud/tuning').Presets)().recommend(model.id,model.provider||'local',model.endpoint,target);
  editingMode??=condition==='baseline'?profile?.editingMode||'tools':'tools';
  if(!['tools','whole-files'].includes(editingMode))throw Error('Unknown editing mode');
  const flow=require('../../browser-workflow'),{strategy}=flow.select(workflow|| (condition==='baseline'?'guided':condition));
  const enhanced=condition!=='baseline',autonomous=strategy==='agent-scripts',bash=['bash','probes'].includes(shell);
  if(enhanced&&(!['guided','agent','agent-scripts'].includes(condition)||kind!=='website'||editingMode!=='tools'))throw Error('Choose a website and a supported agent condition.');
  const starter=Applets.create(existing&&enhanced?'modular':kind,target,existing,spec);
  const initial=starter.project.snapshot(),events=[];
  const app=enhanced&&!existing?Applets.create('modular','site',initial):starter;
  const page=site&&!autonomous&&!bash?null:await browser.create(site?'site':'web');
  const passed=new Set();
  try{
    const execute=site?async(job,signal)=>{
      const {files,actions,route={},command,transform}=job;
      if((autonomous||bash)&&(command!==undefined||transform!==undefined))
        return page.execute({...job,snippets:shell==='probes'},signal);
      if(actions){
        let result;
        await browser.website(files,signal,async(frame,errors)=>{
          if(data)await require('./data-grade').loadSheet(frame,task.fixtures[0].input);
          result=await frame.evaluate(require('../../../src/spud/site-probe'),actions);
          if(errors.length)result={ok:false,text:errors[0]+'\n'+result.text};
        });
        return result;
      }
      const rule=invariants&&require('./invariants').invariant(task.id);
      const checks=await gradePage(browser,task,files,signal,true,{...route,diagnostics:routeHelp,invariant:rule,reversible:task.reversible});
      const first=checks.find(c=>!c.passed);
      const evidence=routeHelp?{checks,partial:!!checks.partial,observation:first?.observation,cause:first?.cause}:{};
      const errors=checks.filter(c=>!c.passed).map(c=>(passed.has(c.name)?'Previously passed. ':'')+c.name+' — '+c.error);
      if(!route.audit)for(const c of checks)if(c.passed)passed.add(c.name);
      return errors.length?{...evidence,ok:false,text:errors.join('\n').slice(0,1200)}:
        {...evidence,ok:true,text:data?'Sample upload, results, controls and downloads passed.':'Three files, controls, layout and both public examples passed.'};
    }:(job,abort)=>page.execute({...job,snippets:shell==='probes'},abort);
    const tools=Applets.toolbox(app,execute,bash,shell==='probes',{sampleUpload:data,agentScripts:autonomous&&(workflow?'js':true)});
    if(data){
      tools.checkOnSave=()=>app.project.read('app.js')!==initial['app.js'];
      tools.brief+=' Each save after changing app.js checks the public spreadsheet and downloads. Passing ends the task.';
    }else if(site){
      tools.checkOnSave=()=>existing?Object.keys(initial).some(name=>app.project.read(name)!==initial[name]):Object.keys(initial).every(name=>app.project.read(name)!==initial[name]);
      tools.brief='Build a working website using only local files. '+contract+
        '\nOnce you change all three files, each save checks the layout, controls and both examples in a browser. Passing ends the task. Fix any errors. You can also call run_tests at any time.';
    }
    if(site&&!data)tools.fileBrief='Build a working website using only local files. '+contract;
    if(enhanced){
      tools.brief+='\n'+tools.stateGuide;
      tools.agentBrief='Offline website. '+contract+' Use run_tests for public checks. The final grader runs independently.';
    }
    const session=new Session({model,tools,strategy,routeHelp,assistance,forkHelp,temporary:true,inspect:true,budgetMs:budgetMs??(site?300000:150000),
      maxTurns:maxTurns??(site?18:10),maxTools:site?32:18,tuning:{...settings(),sampling:{temperature:0.2}},
      sink:event=>{events.push(event);sink?.(event)}});
    session.options={editingMode,...(site&&condition==='baseline'?{browser:{context:48}}:{})};
    if(profile)require('../../../src/spud/tuning').apply(session,{...profile,shell:'tools',editingMode});
    const grade=(files,signal)=>site?gradePage(browser,task,files,signal):gradeFunction(task,files,page.execute,signal);
    const saves=require('../../save-grades').watch({session,app,grade,update,emit:e=>{events.push(e);sink?.(e)}});
    const started=Date.now(),offset=model.trace?.length;
    const cancel=()=>session.cancel();
    signal?.throwIfAborted();
    signal?.addEventListener('abort',cancel,{once:true});
    const submitted=require('../../public-brief').brief({prompt:task.prompt,examples:spec?.examples,entry:'app.js',data,target,whole:editingMode==='whole-files',existing})+(repairNote||'');
    const result=await flow.implement({workflow,session,model,tools,app,prompt:submitted,signal,execute,emit:e=>{events.push(e);sink?.(e)}}).finally(()=>signal?.removeEventListener('abort',cancel));
    signal?.throwIfAborted();
    const elapsedMs=Date.now()-started,files=app.project.snapshot();
    const checks=await grade(files,signal);
    const score=checks.filter(c=>c.passed).length,trace=model.trace?.slice(offset);
    const runtime={target,task:app.task,shell,spec};
    return account({schemaVersion:2,app:'office-'+task.id,officeTask:task.id,level:task.level,
      mode:'applet',shell,task:app.task,target,model:model.id,provider:model.provider||'local',
      checkpoint:{...require('../../../src/spud/schema').capture(session),environment:'browser',runtime},
      started,elapsedMs,seconds:session.budgetMs/1000,tuning:session.tuning,adaptive:session.adaptive,
      teaching:false,promptVersion:require('../../public-brief').version,prompt:submitted,initial,files,events,trace,...(enhanced?{condition}:{}),cost:costOf(trace),toolCalls:result.calls,
      editingMode,stopReason:result.reason,publicPolicy:task.reversible?'reversible-v1':data?'data-v2':invariants&&site&&require('./invariants').invariant(task.id)?'invariants-v1':routeHelp?'route-v1':'legacy',rubric:(task.version===2?task.id+'-v2':task.id==='lot-returns'?'lot-returns-v1':task.id==='lot-desk'?'lot-desk-v1':data?'office-data-v1':site?'office-dom-v4':'office-functions-v1')+(editingMode==='whole-files'?'-whole':''),
      score,best:saves.finish(score),details:{checks,summary:score+'/'+checks.length}});
  }finally{await page?.close()}
}

async function main(){
  const [suite,endpoint,id,...ids]=process.argv.slice(2);
  if(suite==='list'){
    for(const [key,tasks] of Object.entries(suites))for(const t of tasks)console.log(key,t.level,t.id,t.prompt);
    return;
  }
  if(!Object.hasOwn(suites,suite)||!id)throw Error('Choose functions, sites or data, endpoint and model. Use list to preview.');
  const jobs=suites[suite].filter(t=>!ids.length||ids.includes(t.id));
  if(ids.length&&ids.length!==jobs.length)throw Error('Unknown or duplicate task ID');
  const cloud=endpoint==='openrouter';
  const {key,disabled}=cloud?config():{};
  if(cloud&&(disabled||!key))throw Error('OpenRouter credentials required outside CI');
  const tokens=require('../../../src/spud/token-budget'),tokenLimit=tokens.check(Number(process.env.SPUD_TOKEN_LIMIT||tokens.standard));
  const model=cloud?retryBusy(adapter(id,key)):new LocalModel(endpoint,id);
  const profile=new (require('../../../src/spud/tuning').Presets)().recommend(id,cloud?'openrouter':'local',model.endpoint,suite==='functions'?'web':'site');
  const editingMode=process.env.SPUD_EDITING_MODE||profile?.editingMode||'tools';
  await model.connect(AbortSignal.timeout(5000),editingMode);
  const root=path.resolve(__dirname,'../../../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  const dir=fs.mkdtempSync(path.join(root,'spud-applets-office-'+suite+'-'));
  const meta=metadata(),campaign='Office '+suite+' · '+path.basename(dir).slice(-6);
  console.log(campaign,dir);
  const browser=await open();
  try{
    for(const task of jobs){
      // Each task gets a fresh allowance.
      const limited=tokens.budget(model,tokenLimit);
      const row=await trial(task,limited,browser,{editingMode,profile,budgetMs:tokens.guard(model.provider)*1000});
      Object.assign(row,{tokenLimit,outputTokens:limited.tokenBudget.used});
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
