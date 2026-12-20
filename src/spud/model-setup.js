'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {createHash}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const models=require('./local-models.json');
const windows=process.platform==='win32';
const exe=name=>name+(windows?'.exe':'');
const bin=(dir,name)=>path.join(dir,windows?'Scripts':'bin',exe(name));
function available(file){
  try{fs.accessSync(file,fs.constants.X_OK);return fs.statSync(file).isFile()}catch{return false}
}
function find(...names){
  for(const name of names)for(const dir of (process.env.PATH||'').split(path.delimiter)){
    if(!path.isAbsolute(dir)||/\\Microsoft\\WindowsApps$/i.test(dir))continue;
    const file=path.join(dir,exe(name));
    if(available(file))return file;
  }
}
function tools(root){
  const hf=bin(path.join(root,'hf-env'),'hf');
  const server=process.env.SPUD_LLAMA_SERVER;
  const llama=server?require('./start').localServerPath(server)&&available(server)&&server:find('llama-server');
  return {hf:available(hf)?hf:find('hf'),python:find('python3','python','py'),curl:find('curl'),
    powershell:find('pwsh','powershell'),ollama:find('ollama'),llama};
}
function run(program,args,cwd,signal){
  signal.throwIfAborted();
  const env={...process.env,OLLAMA_HOST:'127.0.0.1:11434',HF_HUB_DISABLE_IMPLICIT_TOKEN:'1'};
  delete env.OPENROUTER_API_KEY;delete env.OPENROUTER;
  return new Promise((resolve,reject)=>{
    const child=spawn(program,args,{cwd,windowsHide:true,stdio:'ignore',env,signal});
    child.on('error',()=>reject(Error('Could not run '+path.basename(program)+'. Check the installation.')));
    child.on('close',code=>code===0?resolve():reject(Error(path.basename(program)+' failed (exit '+code+').')));
  });
}
async function valid(file,entry,signal){
  if(fs.statSync(file,{throwIfNoEntry:false})?.size!==entry.size)return false;
  const hash=createHash('sha256');
  for await(const chunk of fs.createReadStream(file,{signal}))hash.update(chunk);
  return hash.digest('hex')===entry.sha256;
}
async function download({model,method,tools:t,root,dir,signal,report,execute}){
  let hf=t.hf;
  for(const [i,entry] of model.files.entries()){
    signal.throwIfAborted();
    const file=path.join(dir,entry.file),partial=file+'.part';
    report('Checking file '+(i+1)+' of '+model.files.length);
    if(await valid(file,entry,signal))continue;
    if(method==='hf'&&!hf){
      report('Installing the Hugging Face CLI in a private Python environment');
      const venv=path.join(root,'hf-env');
      await execute(t.python,['-m','venv',venv],root,signal);
      await execute(bin(venv,'python'),['-m','pip','install','huggingface_hub>=1,<3'],root,signal);
      hf=bin(venv,'hf');
    }
    report('Downloading file '+(i+1)+' of '+model.files.length);
    const url='https://huggingface.co/'+model.repo+'/resolve/'+model.revision+'/'+entry.file;
    if(method==='hf'){
      await execute(hf,['download',model.repo,entry.file,'--revision',model.revision,'--local-dir',dir,'--force-download'],dir,signal);
    }else if(method==='curl'){
      await execute(t.curl,['-q','--fail','--location','--proto','=https','--retry','2','--output',partial,url],dir,signal);
    }else{
      await execute(t.powershell,['-NoProfile','-NonInteractive','-Command',
        "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri '"+url+"' -OutFile '"+entry.file+".part'"],dir,signal);
    }
    report('Verifying SHA-256 for file '+(i+1)+' of '+model.files.length);
    if(!await valid(method==='hf'?file:partial,entry,signal))throw Error('File verification failed. Try a different download method.');
    if(method!=='hf')fs.renameSync(partial,file);
  }
}
const endpoints={ollama:'http://127.0.0.1:11434/v1',llama:'http://127.0.0.1:8080/v1'};
function setup({root=path.join(os.homedir(),'.spudcode','models'),detect=tools,execute=run,
  scan=require('./start').probe,launch=require('./start').localProcess,catalog=models}={}){
  let job=null,controller;
  const owned=new Set();
  function status(){
    const t=detect(root);
    return {models:catalog.map(({id,name,ram,repo,files})=>({id,name,ram,repo,parts:files.length,size:files.reduce((n,f)=>n+f.size,0)})),
      tools:Object.fromEntries(Object.entries(t).map(([k,v])=>[k,!!v])),job};
  }
  async function install(model,method,target,t,signal){
    const dir=path.join(root,model.id,model.revision);
    fs.mkdirSync(dir,{recursive:true});
    const report=message=>{job.message=message};
    await download({model,method,tools:t,root,dir,signal,report,execute});
    signal.throwIfAborted();
    job.file=path.join(dir,model.files[0].file);
    if(target==='file')return report('Verified and saved.');
    const ollama=target==='ollama',endpoint=endpoints[target];
    let ids=await scan(endpoint);
    signal.throwIfAborted();
    const expected=model.files[0].file;
    if(!ollama&&ids!==null&&!ids.includes(expected))throw Error('Port 8080 is in use. Stop the other server before starting this model.');
    if(ids===null){
      report(ollama?'Starting Ollama':'Loading the model in llama.cpp');
      const state=launch(target,job.file,(_name,args,options)=>{
        if(!ollama)args.push('--alias',expected,'-np','1','-c','4096');
        return spawn(t[target],args,{...options,cwd:dir});
      });
      owned.add(state.child);
      state.child.once('close',()=>owned.delete(state.child));
      try{
        for(let i=0;i<180&&ids===null;i++){
          if(state.error)throw Error(state.error);
          await delay(500,undefined,{signal});
          ids=await scan(endpoint);
          if(!ollama&&!ids?.length)ids=null;
        }
        if(state.error||ids===null)throw Error(state.error||'Server did not start. Check available memory and the installation.');
      }catch(e){state.child.kill();throw e}
    }
    signal.throwIfAborted();
    if(ollama){
      report('Registering the model with Ollama');
      fs.writeFileSync(path.join(dir,'Modelfile'),'FROM ./'+model.files[0].file+'\n');
      await execute(t.ollama,['create',model.id,'-f','Modelfile'],dir,signal);
      ids=await scan(endpoint);
    }
    const id=ollama?ids?.find(id=>id===model.id||id===model.id+':latest'):ids?.find(id=>id===expected);
    if(!id)throw Error('Model missing from the server. Refresh models to check again.');
    job.ready={provider:'local',endpoint,id};
    report('Ready on '+(ollama?'Ollama':'llama.cpp')+'.');
  }
  function start({id,method,target}){
    if(job?.busy)throw Error('A model download is already running.');
    const model=catalog.find(m=>m.id===id),t=detect(root);
    if(!model||!['hf','curl','powershell'].includes(method)||!['file','ollama','llama'].includes(target))throw Error('Choose a listed model, download method and destination.');
    if(!t[method]&&!(method==='hf'&&t.python))throw Error('Download tool unavailable. Choose another method.');
    if(target!=='file'&&!t[target])throw Error('Install the selected server or choose download only.');
    if(target==='ollama'&&model.files.length>1)throw Error('Use llama.cpp for split weights.');
    controller=new AbortController();
    const {signal}=controller;
    job={id,method,target,busy:true,message:'Preparing download'};
    install(model,method,target,t,signal).catch(e=>{
      job.error=signal.aborted?'Setup stopped.':e.message+' '+(job.file?'The verified files are saved. Check the runtime and retry.':'Check disk space and your connection, or try another method.');
    }).finally(()=>{job.busy=false});
    return status();
  }
  function stop(){controller?.abort()}
  return {start,status,stop,close(){stop();for(const child of owned)child.kill()}};
}
module.exports={setup};
