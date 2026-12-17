'use strict';
const {testReport}=require('../src/spud/workflow');
const {task}=require('./second-date-contract');
const {feedback}=require('../src/managed/feedback');
const dating={required:['game.py'],async check(files,execute,signal){
  const runs=await execute({source:files['game.py'],inputs:task.examples.map(e=>e.input)},signal);
  for(const [i,example] of task.examples.entries()){
    const report=feedback('python','example '+(i+1),runs[i],example,process.env.SPUD_OUTPUT_DIFF==='1');
    if(report.kind!=='pass'){
      const {diff,...failure}=report;
      return {ok:false,examples:true,text:JSON.stringify({input:example.input,...failure})+
        (diff?'\nPublic output (- expected, + actual)\n'+diff:'')};
    }
  }
  return {ok:true,examples:true,text:'Five public examples passed'};
}};
const kiosk={required:require('./kiosk').required,async check(files,execute,signal){
  const r=await execute({project:files,command:'node --check app.mjs && node --check store.mjs && node --test --test-reporter=tap store.test.mjs'},signal);
  return testReport('javascript',r);
}};
module.exports={dating,kiosk};
