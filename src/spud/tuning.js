'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID}=require('node:crypto');
const {select}=require('./shells');
const {settings}=require('./guidance');

function group(id){
  // Only explicit parameter counts. Avoid interpreting releases or GGUF quantization as size.
  const name=String(id||'').split(/[\\/]/).at(-1).toLowerCase();
  const families=[...name.matchAll(/(?:^|[^a-z])(granite|ministral|mistral|qwen|gemma|bonsai|lfm|llama|phi|smollm|deepseek|ornith)(?=[^a-z]|$)/g)].map(m=>m[1]);
  const family=new Set(families).size===1?families[0]:null;
  const sizes=[...name.matchAll(/(?:^|[-_: .])(\d+(?:\.\d+)?)b(?=$|[-_: .])/g)];
  if(!family||sizes.length!==1||/(\d+x\d+|[-_]a\d+(\.\d+)?b)/.test(name))return null;
  const n=Number(sizes[0][1]);
  if(!n)return null;
  return family+' · '+(n<4?'under 4B':n<=8?'4–8B':n<=16?'over 8–16B':'over 16B');
}
function defaults(shell='auto'){
  return {name:'Startup defaults',shell,adaptive:process.env.SPUD_BATCH_MODE!=='all',
    teach:process.env.SPUD_TEACH==='1',...settings(),sampling:{}};
}
const ranges={temperature:[0,2],top_p:[0.001,1],top_k:[0,1000,true],min_p:[0,1],seed:[0,2147483647,true]};
function sampling(values={},cloud=false){
  const safe={};
  for(const [key,[low,high,integer]] of Object.entries(ranges)){
    const v=values[key];
    if(v==null||cloud&&['top_k','min_p','seed'].includes(key))continue;
    if(!Number.isFinite(v)||v<low||v>high||integer&&!Number.isInteger(v))throw Error('Check '+key+' range');
    safe[key]=v;
  }
  return safe;
}
function validate(p){
  const {name,shell,every,repair,hints,adaptive,teach}=p;
  if(typeof name!=='string'||!/^[^\x00-\x1f]{1,50}$/.test(name)||!name.trim()||name.trim()==='Startup defaults')throw Error('Give the profile a distinct name (1–50 characters).');
  if(p.scope==='sampling')return {scope:p.scope,name:name.trim(),sampling:sampling(p.sampling)};
  select(shell,'python');
  if(![repair,hints,adaptive,teach].every(v=>typeof v==='boolean')||!Number.isInteger(every)||every<0||every>48)
    throw Error('Check harness settings and the interval (0–48).');
  if(p.scope&&p.scope!=='harness')throw Error('Invalid profile type');
  const harness={name:name.trim(),shell,every,repair,hints,adaptive};
  return p.scope?{...harness,scope:p.scope,teach:false,sampling:{}}:{...harness,teach,sampling:sampling(p.sampling)};
}
class Presets{
  constructor(file=path.join(os.homedir(),'.spudcode','tuning.json')){
    this.file=file;this.items=[];this.rules={};
    try{
      const data=JSON.parse(fs.readFileSync(file,'utf8'));
      this.items=data.items.map(p=>({...validate(p),id:p.id}));
      for(const [key,id] of Object.entries(data.rules))if(this.find(id))this.rules[key]=id;
    }catch(e){if(e.code!=='ENOENT')this.error='Cannot read tuning profiles. Check '+file;}
  }
  find(id){return this.items.find(p=>p.id===id)}
  match(model,scope=''){
    const key=group(model);
    return key?this.find(this.rules[scope?scope+'/'+key:key]):undefined;
  }
  change(action,input,model){
    if(this.error)throw Error(this.error);
    const family=group(model),key=family&&(input.scope?input.scope+'/'+family:family),rules={...this.rules};
    let items=this.items.slice(),id=input.id;
    if(id&&!this.find(id))throw Error('Unknown profile');
    if(action==='save'){
      const p=validate(input.profile);
      if(id&&this.find(id).scope!==p.scope)throw Error('Profile type changed');
      if(items.some(item=>item.id!==id&&item.name.toLowerCase()===p.name.toLowerCase()))throw Error('Profile name already exists');
      id||=randomUUID();
      items=items.filter(i=>i.id!==id).concat({...p,id});
    }else if(action==='delete'&&id){
      items=items.filter(i=>i.id!==id);
      for(const k of Object.keys(rules))if(rules[k]===id)delete rules[k];
    }else if(action==='prefer'&&key){
      if(id&&this.find(id).scope!==input.scope)throw Error('Choose a matching profile');
      if(id)rules[key]=id;else delete rules[key];
    }else throw Error('Choose a profile and recognized model group');
    fs.mkdirSync(path.dirname(this.file),{recursive:true,mode:0o700});
    const temp=this.file+'.'+randomUUID();
    fs.writeFileSync(temp,JSON.stringify({items,rules},null,2),{mode:0o600,flag:'wx'});
    fs.renameSync(temp,this.file);
    this.items=items;this.rules=rules;
    return id;
  }
}
function apply(session,p){
  const {repair,hints,every,adaptive,teach,shell}=p;
  session.tools.setShell?.(shell);
  if(session.tools.worker)session.tools.teach=session.options?.teach??teach;
  session.adaptive=adaptive;
  session.tuning={repair,hints,every,sampling:p.sampling,profile:p.name,...(session.tuning?.outputDiff?{outputDiff:true}:{})};
}
module.exports={group,defaults,Presets,sampling,validate,apply};
