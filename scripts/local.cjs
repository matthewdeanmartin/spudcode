'use strict';
// Windows development host. Only the installed workspace can handle requests here.
const fs=require('node:fs');
const path=require('node:path');
const https=require('node:https');
const {access,openBrowser}=require('../src/spud/browser');
const root=path.resolve(__dirname,'..');
const origin='https://spudcode.local';

function reloadable(build){
  let app=build(),pending=false,active=0;
  function refresh(){
    if(!pending||active||!app.idle())return;
    pending=false;
    try{app=build(app.snapshot())}
    catch(error){console.error('Update failed. Keeping previous workspace.',error.message)}
  }
  return {
    update(){pending=true;refresh()},
    async handle(req,res){
      refresh();
      active++;
      try{await app.handle(req,res)}
      finally{active--;refresh()}
    },
    close(){app.close()}
  };
}

async function start({launch=openBrowser,open=true}={}){
  process.chdir(root);
  const dir=path.join(process.env.LOCALAPPDATA,'SpudCode','https');
  const tls={cert:fs.readFileSync(path.join(dir,'site.pem')),key:fs.readFileSync(path.join(dir,'key.pem'))};
  const browser=access(origin,launch);
  const mode='workspace';
  const tools=await require('../src/spud/tools').toolbox({mode});
  const model=new (require('../src/spud/model').LocalModel)(process.env.SPUD_ENDPOINT||process.env.SMALLCODE_BASE_URL||'http://127.0.0.1:18800/v1');
  const watched=['src','skills','ui','bench'].map(folder=>path.join(root,folder));
  const live=reloadable(previous=>{
    if(previous){
      for(const key of Object.keys(require.cache)){
        if(watched.some(dir=>key.startsWith(dir+path.sep)))delete require.cache[key];
      }
    }
    const library=new (require('../src/spud/library').Library)();
    return require('../src/spud/web').workspace({mode,tools,model,library,browserStart:true},{origin,browser},previous);
  });
  const launcher=fs.readFileSync(__filename,'utf8');
  const server=https.createServer(tls,(req,res)=>{
    if(req.url==='/'||req.url==='/bootstrap'){
      let current=false;
      try{current=fs.readFileSync(__filename,'utf8')===launcher}catch{}
      res.setHeader('X-SpudCode-Launcher',current?'current':'restart');
    }
    return live.handle(req,res);
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(443,'127.0.0.2',resolve));
  let timer;
  const update=()=>{clearTimeout(timer);timer=setTimeout(live.update,300)};
  const watchers=watched.map(dir=>fs.watch(dir,{recursive:true},(_,file)=>{
    // Static assets are served from disk without a cache on every request.
    if(dir===path.join(root,'bench')&&!/^(?:results[\\/]|[^\\/]+\.js$)/.test(file||''))return;
    if(dir!==path.join(root,'ui')||file?.endsWith('.json'))update();
  }));
  for(const entry of ['.git/HEAD','.git/refs/heads']){
    if(fs.existsSync(entry))watchers.push(fs.watch(entry,update));
  }
  console.log('Installed workspace at '+origin);
  if(open)await launch(browser.issue()).catch(()=>console.warn('Use Open connected tab at '+origin));
  return {issue:browser.issue,close(){
    clearTimeout(timer);
    for(const watcher of watchers)watcher.close();
    live.close();server.close();server.closeAllConnections();
  }};
}
if(require.main===module)start({open:!process.argv.includes('--no-browser')}).then(app=>process.on('SIGINT',app.close)).catch(e=>{
  console.error('Cannot start local workspace.',e.message);process.exitCode=1;
});
module.exports={start,reloadable};
