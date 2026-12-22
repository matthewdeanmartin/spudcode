'use strict';
const Applets=require('../ui/applets');
const {Session}=require('../src/spud/session');
const flow=require('./browser-workflow');
const probe=require('../src/spud/site-probe');
async function checkSite(browser,files,actions,signal){
  return browser.website(files,signal,async(frame,errors)=>{
    const answer=await frame.evaluate(probe,actions);
    return errors.length?{ok:false,text:errors[0]}:answer;
  });
}
async function grade(browser,page,b,files,signal){
  const checks=[],site=b.target==='site',examples=b.spec.examples;
  for(const [i,pair] of examples.entries()){
    if(site&&!pair.startsWith('!'))continue;
    signal.throwIfAborted();
    const check={name:site?'Step '+(i+1)+' '+pair:'Example '+(i+1),passed:false};
    try{
      if(site){
        const result=await checkSite(browser,files,examples.slice(0,i+1),signal);
        check.passed=result.ok===true;
        if(!check.passed)check.error=result.text;
      }else{
        const [input,expected]=pair,source=files[Applets.templates[b.target].entry];
        const [actual]=await page.execute({source,files,inputs:[input]},signal);
        check.passed=Applets.matches(b.target,input,actual,expected);
        if(!check.passed)check.error='Expected '+JSON.stringify(expected).slice(0,300)+' and received '+String(JSON.stringify(actual)).slice(0,300);
      }
    }catch(e){signal.throwIfAborted();check.error=e.message.slice(0,400)}
    checks.push(check);
  }
  return checks;
}
async function run(model,sink,{studio:b,initial:prior,shell,workflow,signal,profile,budgetMs,repairNote,update}){
  const browser=await require('./applet-browser').open();
  const events=[],emit=e=>{events.push(e);sink(e)};
  try{
    const {spec,target}=b,site=target==='site',task=site?'modular':'custom';
    const page=await browser.create(target);
    const app=Applets.create(task,target,prior||b.files,spec);
    const initial=app.project.snapshot(),started=Date.now();
    const execute=(job,abort)=>site&&job.preview?checkSite(browser,job.files,job.actions||spec.examples,abort):
      site&&job.actions?checkSite(browser,job.files,job.actions,abort):page.execute({...job,snippets:shell==='probes'},abort);
    const {strategy}=flow.select(workflow);
    const tools=Applets.toolbox(app,execute,['bash','probes'].includes(shell),shell==='probes',{agentScripts:strategy==='agent-scripts'&&'js'});
    const session=new Session({model,tools,strategy,sink:emit,budgetMs,inspect:true,record:true,temporary:true,maxTurns:18,maxTools:36});
    if(profile)require('../src/spud/tuning').apply(session,{...profile,shell:'tools',editingMode:'tools'});
    const saves=require('./save-grades').watch({session,app,update,emit,grade:(files,abort)=>grade(browser,page,b,files,abort)});
    const prompt=require('./public-brief').brief({...app,prompt:spec.prompt+(site?'\nPublic interaction checks '+JSON.stringify(spec.examples):''),existing:!!prior})+(repairNote||'');
    const cancel=()=>session.cancel();
    signal.throwIfAborted();signal.addEventListener('abort',cancel,{once:true});
    let result;
    try{result=await flow.implement({workflow,session,model,tools,app,prompt,signal,execute,actions:site?spec.examples:null,emit})}
    finally{signal.removeEventListener('abort',cancel)}
    const files=app.project.snapshot();
    const checks=await grade(browser,page,b,files,signal);
    const score=checks.filter(c=>c.passed).length;
    return {best:saves.finish(score),target,task,spec,initial,files,prompt,events,trace:model.trace,tuning:session.tuning,elapsedMs:Date.now()-started,
      toolCalls:result.calls,stopReason:result.reason,rubric:'studio-'+b.id+'-v'+b.revision,
      details:{checks},total:checks.length,score};
  }finally{await browser.close()}
}
module.exports={run,grade};
