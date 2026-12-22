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
const ranges={max_tokens:[1,131072,true],temperature:[0,2],top_p:[0.001,1],top_k:[0,1000,true],min_p:[0,1],seed:[0,2147483647,true]};
function sampling(values={},cloud=false){
  const safe={};
  for(const [key,[low,high,integer]] of Object.entries(ranges)){
    const v=values[key];
    if(v==null||cloud&&['top_k','min_p','seed'].includes(key))continue;
    if(!Number.isFinite(v)||v<low||v>high||integer&&!Number.isInteger(v))throw Error('Check '+key+' range');
    safe[key]=v;
  }
  if(cloud&&values.reasoning?.effort!=null){
    const effort=values.reasoning.effort;
    if(!['none','low','high'].includes(effort))throw Error('Unknown reasoning effort');
    safe.reasoning={effort};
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
  if(p.editingMode!=null&&!['tools','whole-files'].includes(p.editingMode))throw Error('Invalid editing mode');
  if(p.toolMenu!=null&&!['standard','compact'].includes(p.toolMenu))throw Error('Unknown website tool menu');
  if(p.effort!=null&&!['default','none','low','high'].includes(p.effort))throw Error('Unknown reasoning effort');
  const harness={name:name.trim(),shell,every,repair,hints,adaptive,
    ...(p.toolMenu?{toolMenu:p.toolMenu}:{}),...(p.effort?{effort:p.effort}:{}),...(p.editingMode?{editingMode:p.editingMode}:{})};
  return p.scope?{...harness,scope:p.scope,teach:false,...(p.includeSampling===true?{includeSampling:true,sampling:sampling(p.sampling)}:{sampling:{}})}:{...harness,teach,sampling:sampling(p.sampling)};
}
const bundled=require('./recommendations.json').map(r=>Object.freeze({
  ...validate({scope:'harness',name:r.model.split('/')[1],editingMode:r.editingMode,
    shell:'auto',teach:false,every:3,repair:true,hints:true,adaptive:true}),...r,origin:'bundled'
}));
const websites=require('./website-presets.json').map(r=>Object.freeze({
  ...validate({...r,scope:'harness',shell:'auto',teach:false,includeSampling:true}),
  id:r.id,version:r.version,provider:'openrouter',model:r.model,reason:r.reason,
  target:'site',origin:'bundled'
}));
function target(model,provider='local',endpoint=''){
  return JSON.stringify([provider,provider==='local'?endpoint:'',model]);
}
function stored(p){
  return {...validate(p),id:p.id,version:p.version||1,origin:p.origin==='tuned'?'tuned':'personal',
    ...(p.evidence?{evidence:p.evidence}:{})};
}
class Presets{
  constructor(file=path.join(os.homedir(),'.spudcode','tuning.json')){
    this.file=file;this.items=[];this.rules={};this.history=[];
    try{
      const data=JSON.parse(fs.readFileSync(file,'utf8'));
      if(data.schemaVersion!=null&&data.schemaVersion!==2)throw Error('Unknown preset schema');
      this.items=data.items.map(stored);
      this.history=(data.history||[]).map(stored);
      for(const [key,id] of Object.entries(data.rules))if(this.find(id))this.rules[key]=id;
    }catch(e){if(e.code!=='ENOENT')this.error='Cannot read tuning profiles. Check '+file;}
  }
  find(id){return this.items.find(p=>p.id===id)||bundled.find(p=>p.id===id)||websites.find(p=>p.id===id)}
  recommend(model,provider='local',endpoint='',runtime){
    const key=target(model,provider,endpoint);
    return this.find(this.rules[key])||websites.find(p=>p.target===runtime&&p.model===model&&p.provider===provider)||bundled.find(p=>p.model===model&&p.provider===provider)||
      this.match(model,'harness')||this.match(model);
  }
  // How a local model should save files when no preset applies. Measured results for
  // the same model win. Otherwise small models resend whole files, because they
  // fumble edit calls, and larger ones make edits, which take fewer tokens.
  editing(model){
    const name=String(model).split(/[\\/]/).at(-1).toLowerCase();
    const known=[...bundled,...websites].find(p=>name.includes(p.model.split('/').at(-1).replace(/-\d{4}$/,'')));
    if(known?.editingMode)return known.editingMode;
    const size=/(?:^|[^a-z0-9.])e?(\d+(?:\.\d+)?)b(?![a-z])/.exec(name);
    return size&&Number(size[1])<10?'whole-files':'tools';
  }
  match(model,scope=''){
    const key=group(model);
    return key?this.find(this.rules[scope?scope+'/'+key:key]):undefined;
  }
  change(action,input,model,provider,endpoint,evidence){
    if(this.error)throw Error(this.error);
    const family=group(model),key=family&&(input.scope?input.scope+'/'+family:family),rules={...this.rules};
    let items=this.items.slice(),id=input.id;
    const history=this.history.slice(),old=this.find(id);
    if(old?.origin==='bundled'&&['save','delete','restore'].includes(action))throw Error('Copy the bundled preset first.');
    if(action==='restore'){
      const prior=history.find(p=>p.id===id&&p.version===input.version);
      if(!prior||!old)throw Error('Unknown preset version');
      input={...input,profile:{...prior,version:old.version}};
      action='save';
    }
    if(id&&!this.find(id))throw Error('Unknown profile');
    if(action==='save'){
      const p=validate(input.profile);
      if(id&&this.find(id).scope!==p.scope)throw Error('Profile type changed');
      if(items.some(item=>item.id!==id&&item.name.toLowerCase()===p.name.toLowerCase()))throw Error('Profile name already exists');
      id||=randomUUID();
      if(old&&input.profile.version!=null&&old.version!==input.profile.version)throw Error('Preset changed. Refresh first.');
      if(old)history.push(old);
      items=items.filter(i=>i.id!==id).concat({...p,id,version:(old?.version||0)+1,
        origin:evidence?'tuned':'personal',...(evidence?{evidence}:{})});
    }else if(action==='exact'&&model&&input.scope==='harness'){
      const exact=target(model,provider,endpoint);
      if(id&&old.scope!=='harness')throw Error('Select a harness preset.');
      if(id)rules[exact]=id;else delete rules[exact];
    }else if(action==='delete'&&id){
      items=items.filter(i=>i.id!==id);
      for(const k of Object.keys(rules))if(rules[k]===id)delete rules[k];
    }else if(action==='prefer'&&key){
      if(id&&this.find(id).scope!==input.scope)throw Error('Choose a matching profile');
      if(id)rules[key]=id;else delete rules[key];
    }else throw Error('Choose a profile and recognized model group');
    fs.mkdirSync(path.dirname(this.file),{recursive:true,mode:0o700});
    const temp=this.file+'.'+randomUUID();
    fs.writeFileSync(temp,JSON.stringify({schemaVersion:2,items,rules,history},null,2),{mode:0o600,flag:'wx'});
    fs.renameSync(temp,this.file);
    this.items=items;this.rules=rules;this.history=history;
    return id;
  }
}
function apply(session,p){
  const {repair,hints,every,adaptive,teach,shell}=p;
  session.tools.setShell?.(shell);
  if(session.tools.worker)session.tools.teach=session.options?.teach??teach;
  session.adaptive=adaptive;
  const params=sampling(p.sampling,session.model?.provider==='openrouter');
  if(session.model?.provider==='openrouter'&&p.effort&&p.effort!=='default')params.reasoning={effort:p.effort};
  session.tuning={repair,hints,every,...(p.toolMenu?{toolMenu:p.toolMenu}:{}),sampling:params,profile:p.name,...(p.samplingId?{samplingId:p.samplingId,samplingVersion:p.samplingVersion}:{}),...(p.id?{presetId:p.id,version:p.version,origin:p.origin}:{}),editingMode:p.editingMode||'tools',shell,adaptive,...(session.tuning?.outputDiff?{outputDiff:true}:{})};
}
module.exports={bundled,websites,target,group,defaults,Presets,sampling,validate,apply};
