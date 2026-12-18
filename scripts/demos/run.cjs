'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const {chromium}=require('playwright-core');
const {start}=require('./server.cjs');
const stories=require('./stories.cjs');
const viewport={width:1280,height:800};
const channel=process.env.BROWSER_CHANNEL||'chrome';
const out='docs/public/media';
const firstScreen=story=>story.initial||(story.demo?'.demoHome':'button:text-is("New project")');
async function check(story,url,browser,copy){
  const p=await browser.newPage({viewport});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(10000);
  let step;
  try{
    await p.goto(url);
    await p.locator(firstScreen(story)).waitFor();
    const download=story.download?p.waitForEvent('download',{timeout:30000}).catch(()=>null):null;
    for(step of story.steps){
      const {click,fill,type,js,pause,wait_for,scroll}=step;
      if(click)await p.locator(click).first().click();
      else if(fill||type)await p.locator((fill||type).into).first().fill((fill||type).text);
      else if(js)await p.evaluate(js);
      else if(pause)await p.waitForTimeout(180);
      else if(wait_for)await p.locator(wait_for).waitFor({timeout:story.docker||story.id==='challenge'||wait_for.startsWith('.artifactOutput')?22000:6500});
      else if(scroll)await p.locator(scroll.to).first().scrollIntoViewIfNeeded();
      else throw Error('Unknown action');
    }
    if(download){
      const file=await download;
      if(!file)throw Error('Download missing');
      const filename=path.join(path.dirname(await file.path()),'offline.html');
      await file.saveAs(filename);
      if(copy)fs.copyFileSync(filename,copy);
      await p.context().setOffline(true);
      await p.goto(require('node:url').pathToFileURL(filename).href);
      if(story.download==='form'){
        await p.fill('#quantity','5');await p.locator('output:text-is("$60.00")').waitFor();
      }else await p.locator('article').filter({hasText:'Review the starter.'}).first().waitFor();
    }
    if(errors.length)throw Error(errors.join(', '));
  }catch(e){
    throw Error(JSON.stringify(step)+' '+e.message.split('\n')[0]+' '+(await p.locator('body').innerText()).slice(-480));
  }finally{await p.context().close()}
}
async function record(story,url){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-film-'));
  const file=ext=>path.join(dir,story.id+'.'+ext);
  try{
    const board={url,viewport,cursor:true,wait_for:firstScreen(story),
      scenes:[{name:story.title,do:[{pause:.8},...story.steps,{pause:.7},{screenshot:file('png')},{pause:2}]}]};
    if(story.download){
      // The CLI does not expose the download directory. Reopen the verified
      // export from a separate execution of the same story.
      const source=await start(story);
      const browser=await chromium.launch({channel});
      try{await check(story,source.url,browser,file('html'))}
      finally{source.close();await browser.close()}
      const form=story.download==='form';
      board.scenes[0].do=board.scenes[0].do.slice(0,-2);
      board.scenes.push({name:'Open the saved HTML',open:require('node:url').pathToFileURL(file('html')).href,
        do:[{pause:1},...form?[{fill:{into:'#quantity',text:'5'}},{wait_for:'output:text-is("$60.00")'}]:
          [{wait_for:'article:has-text("Review the starter.") >> nth=0'}],
          {pause:.8},{screenshot:file('png')},{pause:2}]});
    }
    fs.writeFileSync(file('yml'),JSON.stringify(board),{mode:0o600});
    await new Promise((ok,fail)=>{
      const proc=spawn('shot-scraper',['video',file('yml'),'-b',channel,'--timeout','25000','-o',file('webm')],{windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}});
      let log='';
      for(const pipe of [proc.stdout,proc.stderr])pipe.on('data',b=>log=(log+b).slice(-1400));
      proc.once('error',fail);proc.once('exit',code=>code?fail(Error(log.replaceAll(url,'[local]'))):ok());
    });
    for(const ext of ['webm','png'])fs.copyFileSync(file(ext),path.join(out,story.id+'.'+ext));
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
async function main(){
  const [mode,...ids]=process.argv.slice(2);
  if(!['record','check','list'].includes(mode)||ids.some(id=>!stories.some(s=>s.id===id)))throw Error('Use list, check or record and optional story IDs');
  const queue=stories.filter(s=>!ids.length||ids.includes(s.id));
  if(mode==='list')return queue.forEach(s=>console.log(s.id,s.docker?'[Docker]':'',s.title));
  const browser=mode==='check'?await chromium.launch({channel}):null;
  async function worker(){
    while(queue.length){
      const story=queue.shift();
      let server;
      try{
        server=await start(story);
        if(browser)await check(story,server.url,browser);
        else await record(story,server.url);
        console.log('PASS',story.id);
      }catch(e){console.error('FAIL',story.id,e.message);process.exitCode=1}
      finally{server?.close()}
    }
  }
  try{await Promise.all(Array.from({length:2},worker))}finally{await browser?.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
