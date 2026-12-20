'use strict';
// Re-run only the browser, never the model. Preserve original scores and recordings.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../../.smallcode');
async function regrade(tag){
  const {ledger}=require('./cart-report').read(tag);
  const browser=await require('../../applet-browser').open();
  const results={};
  try{
    for(const row of ledger.rows){
      if(!['returns','repair','hard'].includes(row.phase)||row.score==null)continue;
      const record=JSON.parse(fs.readFileSync(path.join(root,'benchmarks','spud-applets-cart-'+tag,row.file)));
      const {task,returns,grade}=require('./lot-desk');
      const grades=[];
      for(const round of record.rounds||[record]){
        const checks=round.details.checks;
        if(!round.files['app.js']?.trim()||round.score===checks.length||!checks.some(c=>/Skipped after Render|Timeout|waitForLoadState/.test(c.error))){
          grades.push(round.score);
          continue;
        }
        const first=await grade(browser,row.phase==='hard'?task:returns,round.files);
        const second=await grade(browser,row.phase==='hard'?task:returns,round.files);
        const bits=list=>list.map(c=>Number(c.passed)).join('');
        if(bits(first)!==bits(second))throw Error('Unstable browser result for '+row.file);
        const score=first.filter(c=>c.passed).length;
        console.log(row.file,round.score,score);
        grades.push(score);
      }
      results[row.file]=grades;
    }
    fs.writeFileSync(path.join(root,'cart-regrade-'+tag+'.json'),JSON.stringify(results));
  }finally{await browser.close()}
}
if(require.main===module)regrade(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
