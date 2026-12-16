'use strict';
// Recheck frozen programs in disposable workers. No model calls and no changes to official scores.
const {toolbox}=require('../src/spud/tools');
const {grade}=require('../bench/cli');
const {submissions,labels,project}=require('./suite-results.cjs');
async function repeat(app,run,execute){
  const masks=[run.details.checks.map(c=>+c.passed).join('')];
  const repeats=app==='password'?4:1;
  for(let i=0;i<repeats;i++){
    const {checks}=await grade(app,run.files,execute,undefined,false,'v1');
    masks.push(checks.map(c=>+c.passed).join(''));
  }
  return masks;
}
// These intentionally useless programs expose the credit awarded for rejecting all flags.
async function controls(execute){
  for(const [app,body] of Object.entries({
    reader:'import sys\nif len(sys.argv)>2: sys.exit(2)\nprint("not a reader")',
    password:'import sys\nif len(sys.argv)>1: sys.exit(2)\nprint("Abcdefghijklm1!Q")'
  })){
    const result=await grade(app,{'main.py':body},execute,undefined,false,'v1');
    console.log(app,result.summary,result.checks.filter(t=>t.passed).map(t=>t.name));
  }
}
async function main(dirs){
  const keys=await labels();
  const tools=await toolbox({mode:'sandbox',template:'python-cli'});
  await controls(tools.worker.execute);
  if(!dirs.length)return;
  for(const {app,model,run} of submissions(dirs)){
    const row=project(run,app,model,keys[app]);
    if(row.score==null)continue;
    const samples=await repeat(app,run,tools.worker.execute);
    console.log(app,model,...samples);
  }
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={repeat};
