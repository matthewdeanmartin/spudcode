'use strict';
// Run locally on the explicit, complete OpenRouter cohort. Export integers
// and trusted identifiers only. Keep all conversations and files private.
const fs=require('node:fs');
const path=require('node:path');
const models=require('../bench/results/capability-v1.json').map(r=>r.model);
const {definitions}=require('../bench/shells');
function snapshot(dir,revision,retryDir){
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected benchmark commit');
  const rows=[];
  for(const model of models)for(const app of Object.keys(definitions)){
    const file=app+'-'+model.replace('/','-')+'.json';
    let r=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
    if(retryDir&&r.stopReason==='error'&&r.toolCalls===0&&r.trace.length===1&&r.trace[0].status===429)
      r=JSON.parse(fs.readFileSync(path.join(retryDir,model.replace('/','-')+'.json'),'utf8'));
    if(r.model!==model||r.app!==app||r.provider!=='openrouter'||r.shell!==definitions[app][0]||
       r.rubric!=='shell-v1'||r.stopReason==='error'||r.mode!=='shell')throw Error('Unexpected recording '+file);
    const {score,elapsedMs,wallMs,toolCalls}=r;
    if(![elapsedMs,wallMs,toolCalls].every(n=>Number.isSafeInteger(n)&&n>=0)||wallMs<elapsedMs||
      (score!==null&&(!Number.isInteger(score)||score<0||score>9||score!==r.details.checks.filter(c=>c.passed).length)))throw Error('Check reported grade '+file);
    rows.push({model,app,provider:'openrouter',revision,rubric:'shell-v1',score,elapsedMs,wallMs,toolCalls});
  }
  return rows;
}
if(require.main===module){
  const rows=snapshot(process.argv[2],process.argv[3],process.argv[4]);
  fs.writeFileSync(path.resolve(__dirname,'../bench/results/spud-s51-shells.json'),JSON.stringify(rows,null,2)+'\n');
}
module.exports={snapshot};
