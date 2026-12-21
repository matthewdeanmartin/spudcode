'use strict';
// The graph sees only the published examples. Final grading stays outside the session.
const methods=require('../src/spud/web-methods');
const Applets=require('../ui/applets');
function select(value='guided'){
  if(methods.choices.some(([k])=>value==='guided:'+k))return {strategy:'guided',method:value.slice(7)};
  return {strategy:require('../src/spud/project-types').functionWorkflow(value)};
}
async function implement({workflow,session,model,tools,app,prompt,signal,execute,actions,emit}){
  const {method}=select(workflow);
  if(!method)return session.run(prompt);
  const deadline=AbortSignal.timeout(session.budgetMs);
  signal=signal?AbortSignal.any([signal,deadline]):deadline;
  let result={calls:0,reason:'starter_passed'};
  const site=app.target==='site';
  const report=await methods.run(method,{
    signal,ms:session.budgetMs,goal:prompt,examples:site?[]:app.examples,checks:actions?JSON.stringify(actions):undefined,
    trace:(name,status)=>emit({kind:'recommendation',at:Date.now(),text:name+' · '+status}),
    check:abort=>tools.evaluatePublic(app.project.snapshot(),abort),
    implement:async(advice,abort)=>{
      abort.throwIfAborted();
      const cancel=()=>session.cancel();
      abort.addEventListener('abort',cancel,{once:true});
      try{return result=await session.run(prompt+'\n'+advice)}
      finally{abort.removeEventListener('abort',cancel)}
    },
    sample:async(contract,abort)=>{
      const reply=await model.chat([{role:'system',content:site?'Return only JSON, an array of test actions with !id=value assertions.':'Return only JSON, two new test pairs [[input,expected]].'},
        {role:'user',content:JSON.stringify(contract)}],[],abort);
      const cases=JSON.parse(reply.message.content);
      if(!Array.isArray(cases)||!cases.length||JSON.stringify(cases).length>4096||
        (site?cases.length>24||!cases.every(x=>typeof x==='string')||!cases.some(x=>x.startsWith('!')):cases.length>4||!cases.every(p=>Array.isArray(p)&&p.length===2)))
        throw Error('Invalid independent sample');
      return cases;
    },
    trial:async(cases,abort)=>{
      const files=app.project.snapshot();
      if(site)return execute({files,actions:cases},abort);
      const values=await execute({source:files[app.entry],files,inputs:cases.map(([x])=>x)},abort);
      return {ok:cases.every(([x,y],i)=>Applets.matches(app.target,x,values[i],y)),text:JSON.stringify(values).slice(0,500)};
    }
  });
  emit({kind:'recommendation',at:Date.now(),text:report.text});
  return result;
}
module.exports={select,implement};
