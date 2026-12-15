'use strict';
// One OpenRouter model, one tool-enabled creation pass. The private grader
// first sees the source after the session has returned.
const fs=require('node:fs');
const path=require('node:path');
const {worker}=require('../containers/run');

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
  return {model:model.id,provider:'openrouter',trace:model.trace,mode:'agent',elapsedMs,score,details,
    image:tools.image,toolsOffered:tools.schemas.map(s=>s.function.name),stopReason:outcome.reason,
    toolCalls:outcome.calls,events};
}
module.exports={run};
