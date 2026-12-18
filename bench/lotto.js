'use strict';
const fs=require('node:fs');
const {Session}=require('../src/spud/session');
const {LocalModel}=require('../src/spud/model');
const {settings}=require('../src/spud/guidance');
const Applets=require('../ui/applets');
const spec={
  prompt:'Create a lotto number picker in app.js. Define function main(data). For input 6 return an array of six different random integers from 1 through 49 inclusive, sorted numerically in ascending order. Draw fresh numbers on each call. For input 0 return [].',
  examples:[[0,[]]]
};
const scripts={
  chat:['Hey can you see the task?','Please do it.'],
  direct:[spec.prompt],
  guided:['Call write_file now to save the complete lotto function in app.js, then call run_tests.'],
  recipe:['Call write_file now with path app.js and the complete JavaScript source. Define function main(data). If data is 0 return []. Otherwise fill a new Set with Math.floor(Math.random()*49)+1 until its size is 6. Return Array.from(theSet).sort((a,b)=>a-b). Then call run_tests.']
};
const inputs=[0,...Array(32).fill(6)];
function grade(rows){
  const draws=rows.slice(1);
  const valid=draws.filter(a=>Array.isArray(a)&&a.length===6&&
    Array.from(a).every((n,i)=>Number.isInteger(n)&&n>=1&&n<=49&&(!i||n>a[i-1])));
  const distinct=new Set(valid.map(a=>a.join(','))).size;
  const zero=Array.isArray(rows[0])&&!rows[0].length;
  return {zero,valid:valid.length,distinct,pass:zero&&rows.length===inputs.length&&valid.length===32&&distinct>1};
}
async function trial(model,execute,mode,seed){
  const app=Applets.create('custom','web',undefined,spec);
  const tools=Applets.toolbox(app,execute,false);
  const events=[],steps=[];
  const session=new Session({model,tools,temporary:true,inspect:true,budgetMs:150000,maxTurns:8,maxTools:16,
    tuning:{...settings(),sampling:{temperature:0.2,seed}},
    sink:e=>{if(['response','usage','tool','error','stop','extracted'].includes(e.kind))events.push(e)}});
  for(const prompt of scripts[mode]){
    const {reason,calls}=await session.run(prompt);
    steps.push({prompt,reason,calls,events:events.splice(0)});
    if(reason==='error'||reason==='deadline')break;
  }
  const source=app.project.read('app.js');
  let checks;
  try{checks=grade(await execute({source,inputs}))}
  catch(e){checks={pass:false,error:e.message.slice(0,500)}}
  return {model:model.id,mode,seed,steps,source,checks};
}
async function main(){
  const [endpoint,id,file,...modes]=process.argv.slice(2);
  if(!file||modes.some(m=>!Object.hasOwn(scripts,m)))
    throw Error('Usage: node bench/lotto.js http://127.0.0.1:8080/v1 model-id output.jsonl [chat direct guided recipe]');
  if(!modes.length)modes.push('chat','direct','guided');
  const model=new LocalModel(endpoint,id);
  await model.connect(AbortSignal.timeout(5000));
  const browser=await require('./applet-browser').open();
  try{
    const fd=fs.openSync(file,'wx');
    try{
      for(const seed of [17,42,73])for(const mode of modes){
        const page=await browser.create('web');
        try{
          const row=await trial(model,page.execute,mode,seed);
          fs.writeSync(fd,JSON.stringify(row)+'\n');
          console.log(seed,mode,row.steps.map(s=>[s.reason,s.calls]),row.checks);
          if(row.steps.some(s=>s.reason==='error'))process.exitCode=1;
        }finally{await page.close()}
      }
    }finally{fs.closeSync(fd)}
  }finally{await browser.close()}
}
module.exports={grade,trial};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
