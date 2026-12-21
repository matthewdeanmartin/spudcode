'use strict';
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {root,read,save}=require('./discovery');
const {createHash}=require('node:crypto');
const build='b13572';
const platforms={
  'win32-x64':['win-cpu-x64.zip','7798987b5d45b2d48709dd3fe905983170529ee2e0838d957a99dbc8600f9529'],
  'win32-arm64':['win-cpu-arm64.zip','dd1bef3d23c5a75486dce83145f077060e8723204fc03a4045f3a4e2b7340a98'],
  'linux-x64':['ubuntu-x64.tar.gz','f86fafd1f059342e6fa4e390c18207a338206e1d2af9dbafbc904c6f7f7ca95b'],
  'linux-arm64':['ubuntu-arm64.tar.gz','ebc957531c9b5f3f2a8dfc922ce822d83013d9911170361095071e8bb9503250'],
  'darwin-arm64':['macos-arm64.tar.gz','627ec803c149e4b2a4158899222858a64fc182c876e69155bb0ed77373e52fde']
};
const asset=platforms[process.platform+'-'+process.arch];
const executable=process.platform==='win32'?'llama-server.exe':'llama-server';
function binary(dir=root){
  for(const sub of ['', 'build/bin','bin','llama-'+build]){
    const file=path.join(dir,'runtime',build,sub,executable);
    if(fs.statSync(file,{throwIfNoEntry:false})?.isFile())return file;
  }
}
async function install(signal,report,dir=root,send=fetch,offline){
  if(!asset)throw Error('Choose an official llama.cpp release for this computer.');
  if(binary(dir))return binary(dir);
  const [name,hash]=asset;
  const url='https://github.com/ggml-org/llama.cpp/releases/download/'+build+'/llama-'+build+'-bin-'+name;
  const folder=path.join(dir,'runtime');
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  const staging=fs.mkdtempSync(path.join(folder,'stage-'));
  try{
    const archive=path.join(staging,name);
    if(offline)fs.copyFileSync(offline,archive);
    else{
      const response=await send(url,{signal});
      if(!response.ok)throw Error('Cannot download llama.cpp (HTTP '+response.status+').');
      let size=0;
      for await(const chunk of response.body){
        size+=chunk.length;
        if(size>100000000)throw Error('Unexpected release size.');
        fs.appendFileSync(archive,chunk);
        report('Downloading llama.cpp · '+(size/1e6).toFixed(1)+' MB');
      }
    }
    signal.throwIfAborted();
    if(createHash('sha256').update(fs.readFileSync(archive)).digest('hex')!==hash)
      throw Error('llama.cpp release verification failed.');
    report('Unpacking verified llama.cpp '+build);
    const extracted=path.join(staging,'runtime',build);
    fs.mkdirSync(extracted,{recursive:true});
    const tar=process.platform==='win32'?path.join(process.env.SystemRoot,'System32','tar.exe'):'/usr/bin/tar';
    await require('node:util').promisify(require('node:child_process').execFile)(tar,['-xf',archive,'-C',extracted],{windowsHide:true,signal,env:{SystemRoot:process.env.SystemRoot,PATH:'/usr/bin:/bin'}});
    if(!binary(staging))throw Error('llama-server missing from this release.');
    fs.copyFileSync(archive,path.join(extracted,'release.archive'));
    fs.renameSync(extracted,path.join(folder,build));
    return binary(dir);
  }finally{fs.rmSync(staging,{recursive:true,force:true})}
}
function local(file){
  return typeof file==='string'&&path.isAbsolute(file)&&!/^([\\/]{2}|\/(?:proc|dev|sys)\/)/i.test(file)&&!file.includes('\0');
}
function catalog(dir,extra){
  const files=new Set(),home=os.homedir();
  let count=0;
  function visit(dir,depth){
    if(!local(dir)||depth<0||count++>=400||files.size>=150)return;
    try{
      for(const item of fs.readdirSync(dir,{withFileTypes:true})){
        const file=path.join(dir,item.name);
        if(item.isDirectory())visit(file,depth-1);
        else if(item.isFile()&&/\.gguf$/i.test(item.name)&&!/^mmproj/i.test(item.name)&&
          !/-000(?!01)\d\d-of-\d+\.gguf$/i.test(item.name))files.add(file);
        if(files.size>=150)break;
      }
    }catch{}
  }
  for(const d of [extra,dir,path.join(home,'models'),path.join(home,'.cache','llama.cpp'),path.join(home,'.lmstudio','models')])visit(d,4);
  const hf=process.env.HF_HUB_CACHE||path.join(process.env.HF_HOME||path.join(home,'.cache','huggingface'),'hub');
  if(local(hf))try{
    for(const name of fs.readdirSync(hf).filter(n=>n.startsWith('models--')).slice(0,60)){
      const snapshots=path.join(hf,name,'snapshots');
      visit(snapshots,3);
      // Hugging Face snapshot entries can be symlinks to the repository's own blobs.
      try{
        for(const rev of fs.readdirSync(snapshots).slice(0,8)){
          const base=path.join(snapshots,rev);
          for(const entry of fs.readdirSync(base,{withFileTypes:true})){
            const file=path.join(base,entry.name);
            if(entry.isSymbolicLink()&&/\.gguf$/i.test(entry.name)&&fs.realpathSync(file).startsWith(path.join(hf,name,'blobs')+path.sep))files.add(file);
          }
        }
      }catch{}
    }
  }catch{}
  if(local(process.env.SPUD_GGUF))files.add(process.env.SPUD_GGUF);
  return [...files].slice(0,150);
}
function folder(value){
  if(value&&(!local(value)||!fs.statSync(value,{throwIfNoEntry:false})?.isDirectory()))throw Error('Choose the full path of an existing local folder.');
  save({folder:value});
}
// Hosted small-web.csv comparison. These scores are family references only.
const sites={'spud-qwen4-35b-a3b':10,'spud-ministral-3-8b':6,'spud-qwen3-14b':5,'spud-ministral-3-3b':3};
function advice(models,free=os.freemem(),goal='apps'){
  const memory=free/1e9;
  const fits=models.filter(m=>Math.max(parseFloat(m.ram)||0,m.size/1e9*1.25+1)<=memory);
  const pick=goal==='speed'?fits.sort((a,b)=>a.size-b.size)[0]:
    fits.sort((a,b)=>(sites[b.id]||0)-(sites[a.id]||0)||b.size-a.size)[0];
  return {free:memory,total:os.totalmem()/1e9,pick:pick?.id};
}
function options(input={}){
  const validate=(n,min,max)=>{if(!Number.isInteger(n)||n<min||n>max)throw Error('Check port, context, GPU layers and CPU threads.');return n};
  return {port:validate(input.port??8080,1024,65535),context:validate(input.context??4096,512,131072),
    layers:validate(input.layers??-1,-1,999),threads:validate(input.threads??0,0,512)};
}
module.exports={install,binary,asset,build,local,catalog,folder,advice,options,read,sites};
