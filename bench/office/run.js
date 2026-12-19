'use strict';
const fs=require('node:fs');
const tasks=require('./tasks.json');
const Applets=require('../../ui/applets');
const {Session}=require('../../src/spud/session');
const {settings}=require('../../src/spud/guidance');
const {LocalModel}=require('../../src/spud/model');
const {adapter,config}=require('../../src/spud/router');
const {open}=require('../applet-browser');

const instruction='Call write_file now to save the complete function main(data) in app.js. Then call run_tests.';
const limits={budgetMs:150000,maxTurns:8,maxTools:16};

async function trial(task,model,execute,capture){
  const spec={prompt:task.prompt,examples:[task.example]};
  const app=Applets.create('custom','web',undefined,spec);
  const starter=app.project.read('app.js');
  const initial=app.project.snapshot();
  const tools=Applets.toolbox(app,execute,false);
  const events=[];
  const session=new Session({...limits,model,tools,temporary:true,inspect:true,
    tuning:{...settings(),sampling:{temperature:0.2}},
    sink:event=>{
      if(capture||['response','extracted','usage','tool','error','stop'].includes(event.kind))events.push(event);
    }});
  const start=Date.now();
  const offset=model.trace?.length;
  const {calls,reason}=await session.run(instruction);
  const elapsedMs=Date.now()-start;
  const source=app.project.read('app.js');
  const changed=source!==starter;
  if(capture)Object.assign(capture,{initial,files:app.project.snapshot(),started:start,
    prompt:instruction,toolsOffered:tools.schemas.map(s=>s.function.name),seconds:limits.budgetMs/1000,
    tuning:session.tuning,adaptive:session.adaptive,teaching:false,
    checkpoint:{...require('../../src/spud/schema').capture(session),environment:'browser',
      runtime:{target:'web',task:'custom',shell:'tools',spec}}});
  const checks=[];
  // A thrown error on one input should not erase the other scores.
  for(const [input,expected] of [task.example,...task.hidden]){
    if(!changed){checks.push({passed:false,error:'Starter unchanged'});continue}
    try{
      const [actual]=await execute({source,inputs:[input]});
      checks.push({passed:Applets.equal(actual,expected)});
    }catch(e){checks.push({passed:false,error:e.message.slice(0,300)})}
  }
  return {suite:'office-v1',task:task.id,level:task.level,target:'web',model:model.id,
    provider:model.provider||'local',trace:model.trace?.slice(offset),elapsedMs,calls,reason,changed,
    source,events,checks,hiddenPassed:checks.slice(1).filter(c=>c.passed).length,
    pass:checks.every(c=>c.passed)};
}

async function main(){
  const [endpoint,id,output,...ids]=process.argv.slice(2);
  if(!output)throw Error('Usage: node bench/office/run.js <local-url|openrouter> <model-id> <output.jsonl> [task-id ...]');
  const selected=ids.length?tasks.filter(t=>ids.includes(t.id)):tasks;
  if(ids.length&&selected.length!==ids.length)throw Error('Unknown or duplicate task ID');
  let model;
  if(endpoint==='openrouter'){
    const {key,disabled}=config();
    if(disabled||!key)throw Error('OpenRouter requires configured credentials outside CI');
    model=adapter(id,key);
  }else model=new LocalModel(endpoint,id);
  await model.connect(AbortSignal.timeout(5000));
  const browser=await open();
  try{
    const fd=fs.openSync(output,'wx',0o600);
    try{
      for(const task of selected){
        const page=await browser.create('web');
        try{
          const row=await trial(task,model,page.execute);
          fs.writeSync(fd,JSON.stringify(row)+'\n');
          console.log(task.id,row.reason,row.calls,'calls',row.hiddenPassed+'/5 hidden',row.pass?'PASS':'FAIL');
          if(row.reason==='error'){
            process.exitCode=1;
            console.error(row.events.find(e=>e.kind==='error')?.text);
            break;
          }
        }finally{await page.close()}
      }
    }finally{fs.closeSync(fd)}
  }finally{await browser.close()}
}
module.exports={trial};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
