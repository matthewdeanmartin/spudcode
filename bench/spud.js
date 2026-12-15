'use strict';
// One local model, one tool-enabled creation pass. The private grader
// first sees the source after the session has returned.
const fs=require('node:fs');
const path=require('node:path');
const {worker}=require('../containers/run');
const {LocalModel}=require('../src/spud/model');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const grader=require('./check-dating');
const task=require('./write-dating');

async function run(model,sink=()=>{}){
  const tools=await toolbox({mode:'sandbox',stack:'python'});
  const events=[];
  const session=new Session({model,tools,required:'game.py',sink:event=>{events.push(event);sink(event)}});
  const start=Date.now();
  const outcome=await session.run(task.prompt);
  const elapsedMs=Date.now()-start;
  const source=tools.project.snapshot()['game.py']||null;
  const details=source ? grader.gradeTranscripts(source,await worker(null,null,'play',{source,inputs:grader.inputs()}))
    : {summary:'Missing game.py',source:null,checks:[]};
  const score=source?details.checks.filter(c=>c.passed).length:null;
  return {model:model.id,provider:'local',mode:'agent',elapsedMs,score,details,
    image:tools.image,toolsOffered:tools.schemas.map(s=>s.function.name),stopReason:outcome.reason,
    toolCalls:outcome.calls,events};
}
module.exports={run};
if(require.main===module){
  const m=new LocalModel(process.env.SPUD_ENDPOINT||process.env.SMALLCODE_BASE_URL||'http://127.0.0.1:18800/v1',process.env.SPUD_MODEL);
  const base=path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(base,{recursive:true});
  const dir=fs.mkdtempSync(path.join(base,'spud-'));
  console.log(dir);
  run(m,e=>console.log(e.kind,e.name||e.reason||e.id||e.output||'',e.kind==='error'?e.text:'')).then(r=>{
    fs.writeFileSync(path.join(dir,'create.json'),JSON.stringify(r,null,2)+'\n',{flag:'wx'});
    console.log(r.details.summary,r.elapsedMs+'ms',r.toolCalls+' calls');
    if(r.score===null)process.exitCode=1;
  }).catch(e=>{console.error(e);process.exitCode=2});
}
