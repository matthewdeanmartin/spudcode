'use strict';
const fs=require('node:fs'),path=require('node:path');
const {config,adapter}=require('../../src/spud/router');
const {retryBusy}=require('../provider');
const {trial}=require('./run');
const tasks=require('./tasks.json');
const model='liquid/lfm-3-1.7b';
async function campaign(){
  const {key,disabled}=config();
  if(disabled||!key)throw Error('OpenRouter credentials required outside CI');
  const root=path.resolve(__dirname,'../../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  const dir=fs.mkdtempSync(path.join(root,'office-liquid-'));
  console.log(dir);
  const meta=require('../../src/spud/metrics').metadata();
  const browser=await require('../applet-browser').open();
  try{
    for(const attempt of [1,2]){
      const queue=tasks.slice();
      async function consume(){
        while(queue.length){
          const task=queue.shift(),page=await browser.create('web');
          try{
            const capture={};
            const row=await trial(task,retryBusy(adapter(model,key)),page.execute,capture);
            const data=JSON.stringify({...row,...meta,...capture,attempt,runtime:page.metrics});
            if(data.includes(key))throw Error('Credential in recording');
            fs.writeFileSync(path.join(dir,task.id+'-'+attempt+'.json'),data,{flag:'wx',mode:0o600});
            console.log(attempt,task.id,row.reason,row.calls,row.hiddenPassed);
            if(row.reason==='error'){
              console.error(row.events.find(e=>e.kind==='error')?.text);
              process.exitCode=1;
              queue.length=0;
            }
          }finally{await page.close()}
        }
      }
      await Promise.all(Array.from({length:4},consume));
      if(process.exitCode)break;
    }
  }finally{await browser.close()}
}
if(require.main===module)campaign().catch(e=>{console.error(e);process.exitCode=1});
