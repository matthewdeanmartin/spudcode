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
  // Use the installed app's site compiler and opaque sandbox. The controller
  // and one-use preview are the only network destinations for this page.
  async function website(files,signal,inspect){
    signal?.throwIfAborted();
    // Spreadsheet pages parse several megabytes of libraries. On a busy or slow
    // computer that is not the app's fault, so give them longer than plain pages.
    const heavy=/vendor\/spud-data\.js/.test(files['index.html']||'');
    let deadline;
    const url=assets.publish(await require('../src/spud/artifact-site').site(files,true));
    const page=await browser.newPage({serviceWorkers:'block',acceptDownloads:false});
    const cancel=()=>page.close().catch(()=>{});
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      signal?.throwIfAborted();
      const allowed=new Set([controller.origin+'/',url]);
      await page.route('**/*',route=>allowed.delete(route.request().url())?route.continue():route.abort());
      await page.routeWebSocket('**/*',socket=>socket.close());
      page.setDefaultTimeout(heavy?6000:1800);
      const errors=[];
      page.on('pageerror',e=>{
        if(errors.length>=8)return;
        const at=/spud-app\.js:(\d+):(\d+)/.exec(e.stack||'');
        const where=at?'app.js:'+at[1]+':'+at[2]+' ':'';
        const line=at?files['app.js']?.split(/\r?\n/)[Number(at[1])-1]:null;
        errors.push(where+e.message.slice(0,230)+(line?'\n'+line.trim().slice(0,150):''));
      });
      // The empty controller belongs to the harness. Give cold starts room
      // without extending the time allowed for app interactions.
      try{await page.goto(controller.origin,{timeout:6000})}
      catch(error){error.controllerUnavailable=true;throw error}
      const [frame]=await Promise.all([page.waitForEvent('framenavigated',{predicate:f=>f.url()===url,timeout:10000}),page.evaluate(src=>{
        const f=document.createElement('iframe');
        f.setAttribute('sandbox','allow-scripts');
        f.width='900';f.height='700';f.src=src;document.body.append(f);
      },url)]);
      // Under parallel load even a small page can take longer to parse than an
      // interaction. Keep the ordinary action and overall deadlines intact.
      await frame.waitForLoadState('load',{timeout:heavy?15000:6000});
      // Frame navigation can precede the first layout of the embedded page.
      await frame.waitForFunction(()=>document.readyState==='complete'&&innerWidth===900,null,{timeout:6000});
      await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      // The time limit covers checking the app, not opening the page.
      deadline=setTimeout(cancel,heavy?40000:15000);
      return await Promise.race([inspect(frame,errors),new Promise((_,reject)=>{
        page.once('close',()=>reject(Error('Website closed or cancelled')));
      })]);
    }finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancel);await cancel()}
  }
  return {create,website,async close(){assets.close();controller.close();await browser.close()}};
}
module.exports={open};
