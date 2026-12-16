'use strict';
// Regrade only frozen submissions. The model is never consulted. No project code runs on the host.
const path=require('node:path');
const {archive}=require('../src/spud/archive');
const {worker}=require('../containers/run');
const {toolbox}=require('../src/spud/tools');
const dating=require('../bench/check-dating');
const model='prism-ml/ternary-bonsai-2-9b';

async function replay(r,execute,rubric){
  const files=r.files||{'game.py':r.details.source};
  if(r.app==='dating'){
    const source=files['main.py']||files['game.py'];
    const runs=await worker(null,null,'play',{source,inputs:dating.inputs(),...(files['main.py']?{filename:'main.py',app:files['app.py']||''}:{})});
    return dating.gradeTranscripts(source,runs);
  }
  if(r.app==='kiosk')return require('../bench/kiosk').grade(files,execute,!!files['src/store.mjs']);
  return require('../bench/cli').grade(r.app,files,execute,undefined,false,rubric);
}
async function main(){
  const a=archive(path.resolve(__dirname,'../.smallcode/benchmarks'));
  const rows=a.list().filter(r=>r.model===model);
  if(!rows.length)throw Error('No private Bonsai recordings found');
  for(const row of rows){
    const r=a.read(row.id);
    const tools=await toolbox({mode:'sandbox',template:r.app==='kiosk'?'browser':'python-cli'});
    const calls=r.events.filter(e=>e.kind==='tool'),edits=calls.filter(e=>e.changed);
    let grade='missing';
    if(r.score!=null){
      const checks=(await replay(r,tools.worker.execute,process.argv[2])).checks;
      grade=checks.filter(c=>c.passed).length;
    }
    console.log(r.app,r.mode,r.elapsedMs,'saved',r.score,'replay',grade,'edits',edits.length,'test edits',edits.filter(e=>/^(tests?|spec)\//.test(e.target)).length,'failed tools',calls.filter(e=>!e.ok).length);
  }
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={replay};
