'use strict';
const fs=require('node:fs'),path=require('node:path');
const {listen,runner}=require('../src/spud/applet-assets');
async function open(){
  const {chromium}=require('playwright-core');
  const channel=process.env.SPUD_CHROMIUM||'chrome';
  const browser=await chromium.launch({channel,chromiumSandbox:true}).catch(error=>{
    if(!process.env.SPUD_CHROMIUM&&process.platform==='win32')return chromium.launch({channel:'msedge',chromiumSandbox:true});
    throw error;
  });
  const controller=await listen((req,res)=>res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><body></body>'));
  const assets=await runner(controller.origin);
  async function create(target){
    const page=await browser.newPage();
    const metrics=[];
    await page.goto(controller.origin);
    await page.addScriptTag({content:fs.readFileSync(path.resolve(__dirname,'../ui/applet-client.js'),'utf8')});
    await page.evaluate(async origin=>{
      window.runner=await appletRunner(origin,m=>window.stats=m);
    },assets.origin);
    return {metrics,close:()=>page.close(),async execute(job,signal){
      signal?.throwIfAborted();
      const cancel=()=>page.evaluate(()=>window.aborter?.abort()).catch(()=>{});
      signal?.addEventListener('abort',cancel,{once:true});
      try{
        const {result,stats}=await page.evaluate(async job=>{
          window.aborter=new AbortController();
          window.stats=undefined;
          const result=await runner.execute(job,window.aborter.signal);
          return {result,stats:window.stats};
        },{...job,target});
        metrics.push(stats);
        if(job.inspect&&job.vision){
          // Capture only the isolated generated form. No workspace or desktop pixels.
          const frame=page.locator('iframe');
          await frame.evaluate(el=>el.style.left='0px');
          try{
            result.image='data:image/jpeg;base64,'+(await frame.screenshot({type:'jpeg',quality:72,timeout:5000})).toString('base64');
          }finally{await frame.evaluate(el=>el.style.left='-2000px')}
        }
        return result;
      }finally{signal?.removeEventListener('abort',cancel)}
    }};
  }
  return {create,async close(){assets.close();controller.close();await browser.close()}};
}
module.exports={open};
