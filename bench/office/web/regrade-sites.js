'use strict';
// Offline only. Read private artifacts, print aggregate-safe columns, never
// rewrite original evidence or send grading results into a model session.
const path=require('node:path'),fs=require('node:fs');
const {suites}=require('./catalog');
const {gradeSite}=require('./dom');
const {invariant}=require('./invariants');
async function regrade(dir){
  const browser=await require('../../applet-browser').open();
  const files=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort();
  console.log('round,model,task,original,replay,examples,extended');
  async function worker(){
    while(files.length){
      const r=JSON.parse(fs.readFileSync(path.join(dir,files.shift())));
      if(r.providerError||r.noResponse||r.stopReason==='error')continue;
      const task=suites.sites.find(t=>t.id===r.officeTask);
      const rule=invariant(task.id);
      const grade=async publicOnly=>{
        const checks=await gradeSite(browser,task,r.files,AbortSignal.timeout(30000),publicOnly,{invariant:rule});
        if(checks.some(c=>c.name==='Render'))throw Error('Browser unavailable on '+task.id);
        return checks;
      };
      const pub=await grade(true),score=(await grade(false)).filter(c=>c.passed).length;
      console.log([r.round,r.model,r.officeTask,r.score,score,+pub.slice(0,5).every(c=>c.passed),+pub.every(c=>c.passed)].join(','));
    }
  }
  try{await Promise.all([worker(),worker()])}finally{await browser.close()}
}
if(require.main===module)regrade(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
