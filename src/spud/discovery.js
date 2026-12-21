'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {LocalModel}=require('./model');
const root=path.join(os.homedir(),'.spudcode');
const settings=path.join(root,'connections.json');
const defaults={ollama:'http://127.0.0.1:11434/v1',llama:'http://127.0.0.1:8080/v1'};
function read(file=settings){
  try{
    const v=JSON.parse(fs.readFileSync(file,'utf8'));
    return v?.version===1?v:{};
  }catch{return {}}
}
function save(change,file=settings){
  const state={...read(file),...change,version:1};
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const temp=file+'.'+require('node:crypto').randomUUID();
  fs.writeFileSync(temp,JSON.stringify(state,null,2),{mode:0o600,flag:'wx'});
  fs.renameSync(temp,file);
}
function endpoint(env=process.env,state=read()){
  return env.SPUD_ENDPOINT||env.SMALLCODE_BASE_URL||state.endpoint||'http://127.0.0.1:18800/v1';
}
function remember(url,id,file=settings){
  const clean=new LocalModel(url).endpoint;
  if(typeof id!=='string'||!id.trim()||id.length>512)throw Error('Choose a served model.');
  const prev=read(file);
  save({endpoint:clean,id,recent:[clean,...(prev.recent||[]).filter(x=>x!==clean)].slice(0,6)},file);
}
async function listeners(){
  // Query only server processes. Never read command lines or probe a port range.
  const run=(file,args)=>promisify(execFile)(file,args,{windowsHide:true,timeout:3500,maxBuffer:1024*1024}).then(r=>r.stdout);
  const ports={};
  try{
    if(process.platform==='win32'){
      const base=path.join(process.env.SystemRoot,'System32');
      const [tasks,net]=await Promise.all([run(path.join(base,'tasklist.exe'),['/FO','CSV','/NH']),run(path.join(base,'netstat.exe'),['-ano','-p','TCP'])]);
      for(const [,name,pid] of tasks.matchAll(/^"(llama-server|ollama)\.exe","(\d+)"/gmi)){
        for(const [,port,owner] of net.matchAll(/^\s*TCP\s+(?:127\.0\.0\.1|0\.0\.0\.0):(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$/gmi))
          if(owner===pid)ports[port]=name.toLowerCase()==='ollama'?'ollama':'llama';
      }
    }else{
      const list=await run('lsof',['-nP','-a','-c','llama-server','-c','ollama','-i4TCP','-sTCP:LISTEN','-Fcn']);
      let kind;
      for(const line of list.split('\n')){
        if(line.startsWith('c'))kind={'cllama-server':'llama','collama':'ollama'}[line];
        const m=line.match(/^n(?:127\.0\.0\.1|\*):(\d+)$/);
        if(kind&&m)ports[m[1]]=kind;
      }
    }
  }catch{/* Minimal systems can use explicit endpoints. */}
  return ports;
}
async function candidates(env=process.env,state=read(),detect=listeners){
  const urls={...defaults};
  const add=(name,url)=>{
    if(!url)return;
    try{
      const clean=new LocalModel(url).endpoint;
      if(!Object.values(urls).includes(clean))urls[name]=clean;
    }catch{}
  };
  add('local',endpoint(env,state));
  add('standard','http://127.0.0.1:18800/v1');
  for(const [i,url] of (state.recent||[]).slice(0,6).entries())add('saved'+i,url);
  const host=env.OLLAMA_HOST?.match(/^(?:http:\/\/)?(?:localhost|127\.0\.0\.1):(\d+)\/?$/);
  if(host)add('ollamaCustom','http://127.0.0.1:'+host[1]+'/v1');
  for(const [port,kind] of Object.entries(await detect()).slice(0,12)){
    const url='http://127.0.0.1:'+port+'/v1';
    if(!Object.values(defaults).includes(url)){
      const existing=Object.keys(urls).find(id=>urls[id]===url);
      if(existing)delete urls[existing];
      add(kind+port,url);
    }
  }
  return urls;
}
async function inspect(id,url,scan=require('./start').probe){
  const model=new LocalModel(url);
  const get=async path=>{
    try{return (await require('./local-http').request(model.port,null,AbortSignal.timeout(1200),path)).body}catch{return null}
  };
  const ids=await scan(url);
  const hint=id.startsWith('ollama')?'Ollama':id.startsWith('llama')?'llama.cpp':'Local server';
  if(!ids){
    const health=await get('/health');
    return {id,endpoint:url,kind:hint,loading:/loading model/i.test(health?.error?.message||''),count:null};
  }
  const tags=await get('/api/tags');
  const ollama=Array.isArray(tags?.models);
  const running=ollama?(await get('/api/ps'))?.models:null;
  const llama=!ollama&&(await get('/health'))?.status==='ok';
  return {id,endpoint:url,kind:ollama?'Ollama':llama?'llama.cpp':hint,ids,count:ids.length,
    loaded:Array.isArray(running)?running.map(x=>x.name).filter(x=>typeof x==='string'):undefined};
}
async function inventory(){
  const entries=Object.entries(await candidates());
  return Promise.all(entries.map(([id,url])=>inspect(id,url)));
}
async function initial(env=process.env,state=read()){
  const base=endpoint(env,state);
  if(env.SPUD_ENDPOINT||env.SMALLCODE_BASE_URL)return new LocalModel(base);
  const urls=Object.values(await candidates(env,state));
  const ready=(await Promise.all(urls.map(async url=>({url,ids:await require('./start').probe(url)})))).filter(r=>r.ids?.length);
  const row=ready.find(r=>r.url===state.endpoint)||(ready.length===1?ready[0]:null);
  return new LocalModel(row?.url||base,row?.ids.includes(state.id)&&row.url===state.endpoint?state.id:row?.ids.length===1?row.ids[0]:undefined);
}
module.exports={root,read,save,remember,defaults,candidates,inspect,inventory,initial,endpoint};
