'use strict';
// Reserve each timed-out generation at its full frozen ceiling, permanently.
// Never replay an incomplete submission or treat an unknown receipt as zero.
const fs=require('node:fs'),path=require('node:path');
const plan=require('./results/refocus/manifest.json');
const root=path.resolve(__dirname,'../.smallcode/refocus');
const file=path.join(root,'ledger.json');
const ledger=require(file);
if(ledger.reserved>1e-8)throw Error('Requests still running');
if(ledger.uncertain){
  let billed=0,missing=0,requests=0;
  for(let n=1;n<=5;n++)for(const j of plan.jobs){
    const dest=path.join(root,'round-'+n,j.key+'.json');
    if(!fs.existsSync(dest))continue;
    for(const t of require(dest).trace){
      requests++;
      if(Number.isFinite(t.cost)&&t.cost>=0)billed+=t.cost;
      else if(!([400,404,429].includes(t.status)&&!t.generationId&&!t.provider&&!t.tokens)){
        missing+=plan.profiles[j.id].price.reserve;
      }
    }
  }
  if(requests!==ledger.requests||billed+missing>plan.cap||billed+missing+1e-8<ledger.spent||!missing)
    throw Error('Could not bound receipts');
  Object.assign(ledger,{spent:billed+missing,uncertain:false,unconfirmed:missing});
  fs.writeFileSync(file,JSON.stringify(ledger,null,2)+'\n');
  console.log('Reported',billed,'held at full price',missing);
}
