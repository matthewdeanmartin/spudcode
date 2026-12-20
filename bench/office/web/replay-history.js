'use strict';
// Offline only. Compare added public checks against the already-scored snapshot.
const fs=require('node:fs'),path=require('node:path');
const {grade,task,returns}=require('./lot-desk');
async function main(){
  const tag=process.argv[2];
  const {ledger}=require('./cart-report').read(tag);
  const browser=await require('../../applet-browser').open();
  try{
    for(const row of ledger.rows.filter(r=>['hard','returns'].includes(r.phase)&&r.score!=null)){
      const r=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../../.smallcode/benchmarks/spud-applets-cart-'+tag,row.file)));
      const checks=await grade(browser,row.phase==='hard'?task:returns,r.files,undefined,true,{reversible:true});
      const passes=list=>list.every(c=>c.passed);
      console.log([row.phase,row.id,row.condition,row.score,passes(checks.slice(0,5)),passes(checks)].join(','));
    }
  }finally{await browser.close()}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
