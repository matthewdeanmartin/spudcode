'use strict';
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {setTimeout:delay}=require('node:timers/promises');
const {LocalModel}=require('./model');
const {Router}=require('./router');
const {authenticated,browserLibrary,browserRouter}=require('./applet-web');
const presets={
  ollama:'http://127.0.0.1:11434/v1',
  llama:'http://127.0.0.1:8080/v1'
};
function services(env){
  const local=new LocalModel(env.SPUD_ENDPOINT||env.SMALLCODE_BASE_URL||'http://127.0.0.1:18800/v1');
  return Object.values(presets).includes(local.endpoint)?presets:{...presets,local:local.endpoint};
}
async function probe(endpoint){
  try{return await new LocalModel(endpoint).models(AbortSignal.timeout(1100))}
  catch{return null}
}
function localServerPath(server){
  return !!server&&path.isAbsolute(server)&&!/^(\\\\|\/\/)/.test(server)&&
    !!fs.statSync(server,{throwIfNoEntry:false})?.isFile();
}
function command(provider,file,server){
  if(provider==='ollama')return ['ollama','serve'];
  if(provider!=='llama')throw Error('Choose Ollama or llama.cpp.');
  if(typeof file!=='string'||!path.isAbsolute(file)||/^(\\\\|\/\/)/.test(file)||!file.toLowerCase().endsWith('.gguf')||
    !fs.statSync(file,{throwIfNoEntry:false})?.isFile())throw Error('Enter the full local path of an existing .gguf file.');
  if(server&&!localServerPath(server))
    throw Error('Set SPUD_LLAMA_SERVER to the full local path of the llama-server executable.');
  return [server||'llama-server','--model',file,'--host','127.0.0.1','--port','8080','--jinja'];
}
// Only these two fixed commands can be started. Existing servers are never owned.
function localProcess(provider,file,run=spawn){
  const installed=run===spawn?require('./model-setup').tools(path.join(require('./discovery').root,'models')):{};
  const [name,...args]=command(provider,file,process.env.SPUD_LLAMA_SERVER||installed.llama);
  const env={...process.env,OLLAMA_HOST:'127.0.0.1:11434'};
  delete env.OPENROUTER_API_KEY;delete env.OPENROUTER;
  const child=run(provider==='ollama'&&installed.ollama||name,args,{env,windowsHide:true,stdio:['ignore','ignore','inherit']});
  const state={child};
  child.once('error',e=>{state.error=e.code==='ENOENT'?'Install '+name+' and put it on PATH, then retry.':'Cannot start '+name+'. Check permissions.'});
  child.once('exit',()=>{state.error=name+' stopped. Check the terminal for details.'});
  return state;
}
async function start({launch,endpoints,scan=probe,run=localProcess,
  routerFactory=()=>new Router(),open=browserLibrary,library,tuningFile}={}){
  const discovery=require('./discovery');
  const detected=!endpoints;
  const saved=detected?discovery.read():{};
  endpoints??=await discovery.candidates();
  const rows=()=>Promise.all(Object.entries(endpoints).map(async([id,endpoint])=>{
    const ids=await scan(endpoint);
    return {id,endpoint,count:ids?.length??null,model:endpoint===saved.endpoint&&ids?.includes(saved.id)?saved.id:ids?.length===1?ids[0]:undefined};
  }));
  const ready=(await rows()).filter(r=>r.count);
  const workspace=(model,router=routerFactory())=>open({model,router,launch,library,tuningFile});
  const preferred=ready.find(r=>r.endpoint===discovery.endpoint(process.env,saved)&&r.model===saved.id&&saved.id);
  if(preferred)return workspace(new LocalModel(preferred.endpoint,preferred.model));
  if(ready.length===1)return workspace(new LocalModel(ready[0].endpoint,ready[0].model));
  const owned=new Map();
  let busy=false,app,closed=false;
  const server=await authenticated(async(req,res,json,input)=>{
    if(req.method==='GET'){
      const asset=require('./ui-assets').get(req.url);
      if(asset)return res.writeHead(200,{'Content-Type':asset[1]}).end(fs.readFileSync(path.join(__dirname,'../../ui',asset[0])));
      const files={'/':['start.html','html'],'/start.js':['start.js','javascript'],'/studio.css':['studio.css','css']};
      if(!Object.hasOwn(files,req.url))return res.writeHead(404).end();
      const [name,type]=files[req.url];
      return res.writeHead(200,{'Content-Type':'text/'+type+'; charset=utf-8'}).end(fs.readFileSync(path.join(__dirname,'../../ui',name)));
    }
    if(req.url==='/status'){
      if(detected)endpoints=await discovery.candidates();
      const installed=require('./model-setup').tools(path.join(discovery.root,'models'));
      return json(200,{services:await rows(),cloud:routerFactory().status().ready,gguf:!!process.env.SPUD_GGUF,
        installed:{ollama:!!installed.ollama,llama:!!installed.llama}});
    }
    if(req.url!=='/open'||busy||closed)throw Error('Setup is busy. Try again shortly.');
    if(app)return json(200,{url:app.issue()});
    busy=true;
    try{
      const {provider}=input;
      const router=routerFactory();
      let model;
      if(provider==='openrouter')model=browserRouter(router);
      else if(provider==='later')model=new LocalModel(detected?discovery.endpoint():endpoints.local||endpoints.ollama);
      else{
        if(typeof provider!=='string'||!Object.hasOwn(endpoints,provider))throw Error('Select a listed provider.');
        const endpoint=endpoints[provider];
        let ids=await scan(endpoint);
        if(!ids&&input.start===true&&Object.hasOwn(presets,provider)){
          if(closed)throw Error('Setup closed.');
          let state=owned.get(provider);
          if(!state||state.error){
            state=run(provider,input.file||process.env.SPUD_GGUF);
            owned.set(provider,state);
          }
          const until=Date.now()+12000;
          while(!closed&&!ids&&Date.now()<until){
            if(state.error)throw Error(state.error);
            await delay(350);
            ids=await scan(endpoint);
          }
        }
        if(!ids)throw Error('No response yet. If the server is loading, wait and check again.');
        if(!ids.length)throw Error(provider==='ollama'?'Ollama is running but has no models. Download a tool-capable model in Ollama, then check again.':'Load a model on the server, then check again.');
        model=new LocalModel(endpoint,ids.length===1?ids[0]:undefined);
      }
      if(closed)throw Error('Setup closed.');
      app=await workspace(model,router);
      if(closed){app.close();return}
      json(200,{url:app.url});
    }finally{busy=false}
  })(launch);
  return {url:server.url,close(){
    if(closed)return;
    closed=true;server.close();app?.close();
    for(const {child} of owned.values())if(child.exitCode===null&&!child.killed)child.kill();
  }};
}
module.exports={start,probe,command,services,localProcess,localServerPath};
