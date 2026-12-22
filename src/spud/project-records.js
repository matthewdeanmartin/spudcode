'use strict';
const {randomUUID}=require('node:crypto');
const {Session}=require('./session');
const types=require('./project-types');
const schema=require('./schema');
const {digest}=require('./revisions');
const {validate}=require('./artifacts');
const {localPort}=require('./local-http');

function browserOptions(input){
  if(input===undefined)return {};
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid browser project settings.');
  const browser={compact:input.compact===true};
  if(['ask','allowed'].includes(input.consult)){
    browser.consult=input.consult;
    browser.localOnly=input.localOnly!==false;
  }
  if(input.method){
    if(!require('./web-methods').choices.some(([key])=>key===input.method))throw Error('Choose a supported method.');
    browser.method=input.method;
  }
  if(input.skill){
    const skill=require('./skill-pack').validate(input.skill);
    if(require('./skills').names.includes(skill.name))throw Error('Use a distinct project skill name.');
    browser.skill=skill.files;
  }
  if(input.stateful===true)browser.stateful=true;
  for(const [key,min,max] of [['turns',1,100],['minutes',1,120],['tokens',500,1000000],['cost',0.001,100],['context',8,256]]){
    const value=input[key];
    if(value==null||value==='')continue;
    if(!Number.isFinite(value)||value<min||value>max||key!=='cost'&&!Number.isInteger(value))
      throw Error('Choose '+key+' from '+min+' to '+max+'.');
    browser[key]=value;
  }
  if(input.checks){
    if(typeof input.checks!=='string'||input.checks.length>8192)throw Error('Use up to 8192 characters of interaction checks.');
    let actions;
    try{actions=JSON.parse(input.checks)}catch{throw Error('Use a JSON array of actions such as ["add","!result=1"].')}
    require('./expectations').validate('actions',actions);
    if(!actions.some(a=>/^![^=]+=/.test(a)))throw Error('Include an expected value such as !result=1.');
    browser.checks=JSON.stringify(actions);
  }
  return {browser};
}
function options({browser,instructions='',teach=false,preferred=null,editOnly=false,editingMode,presetId}){
  if(typeof instructions!=='string'||Buffer.byteLength(instructions)>8192||instructions.includes('\0')||
    typeof teach!=='boolean'||typeof editOnly!=='boolean')throw Error('Use project instructions up to 8 KiB.');
  if(preferred){
    const {provider,id,endpoint}=preferred;
    if(!['local','openrouter'].includes(provider)||typeof id!=='string'||!id.trim()||id.length>512||/[\x00-\x1f]/.test(id))
      throw Error('Choose a provider and model.');
    preferred={provider,id,...provider==='local'?{endpoint:'http://127.0.0.1:'+localPort(endpoint)+'/v1'}:{}};
  }
  if(presetId&&(typeof presetId!=='string'||presetId.length>150))throw Error('Invalid preset');
  if(editingMode&&!['tools','whole-files'].includes(editingMode))throw Error('Choose a supported editing mode.');
  return {...browserOptions(browser),instructions,teach,preferred,editOnly,...(editingMode?{editingMode}:{}),...(presetId?{presetId}:{})};
}
function update(library,session,saved,changes){
  if(session.name===saved.name){
    if(session.diskToken()!==saved.token)throw Error('Project changed. Reopen it first.');
    session.updateMetadata(changes);
  }else library.write(saved.name,{...saved,...changes},saved.token);
}
function list(saved){
  return (saved.candidates||[]).map(({id,at,record})=>{
    const a=record.artifact,b=record.benchmark;
    return {id,at,title:record.title,model:a?.model||b?.model,score:a?.score??b?.score,cost:a?.cost??b?.cost,
      artifact:!!a,target:a?.target,source:b?.source,compact:!!b?.compact,shell:b?.shell,execution:a?.execution};
  });
}
// These are private read-only recordings, never messages for the active model.
// Keep the file tree in the recording even when the working project moves on.
function candidate(record){
  if(!record||typeof record.title!=='string'||!record.title.trim()||!Array.isArray(record.events)||!record.events.length||
    record.events.some(e=>typeof e?.kind!=='string'||!Number.isFinite(e.at)))throw Error('Choose a recorded session with events.');
  const {artifact:a,events,title,benchmark,checkpoint}=schema.recording(record);
  if(a){
    if(['name','app','template','target','model','task','origin','execution','id'].some(k=>a[k]!=null&&typeof a[k]!=='string'))
      throw Error('Invalid artifact metadata.');
    validate(a);
  }
  if(benchmark&&(['id','model','shell','source'].some(k=>benchmark[k]!=null&&typeof benchmark[k]!=='string')||!Array.isArray(benchmark.blocks)||benchmark.blocks.some(b=>typeof b?.label!=='string'||typeof b.text!=='string')))
    throw Error('Invalid benchmark report.');
  return {id:randomUUID(),at:Date.now(),record:{schemaVersion:2,title:title.slice(0,512),events,benchmark,artifact:a,checkpoint}};
}
function recover(record){
  const {artifact:a,benchmark:b,checkpoint:c,events}=record;
  if(!a)return {level:'view',reason:'The recording contains no working files. Attach it as evidence or choose a recording with source.'};
  const {info}=validate(a);
  const exact=!!(c?.filesHash&&c.filesHash===digest(a.files));
  const r=exact?c.runtime:null;
  const target=a.target||r?.target,task=a.task||r?.task;
  const menu=r?.shell||b?.shell||a.shell||'tools';
  const runtime=target&&task?types.runtime(target,task,a.spec||r?.spec,menu):undefined;
  if(!runtime&&!info.stack)return {level:'view',reason:'This file layout has no compatible project template. Download the source or attach it as evidence.'};
  const environment=runtime?runtime.target==='docker'?'docker':'browser':
    c?.environment==='edit'||a.execution==='Edit only'?'edit':'docker';
  const p={environment,runtime,template:runtime?types.templateId(runtime):info.id,stack:info.stack};
  let history=exact?schema.messages(c.history):[];
  const prompt=typeof b?.prompt==='string'?b.prompt:b?.blocks?.find(x=>x.label==='Specification')?.text;
  const dialogue=events.filter(e=>['task','answer'].includes(e.kind)&&typeof e.text==='string')
    .map(e=>({role:e.kind==='task'?'user':'assistant',content:e.text}));
  if(!dialogue.some(m=>m.role==='user')&&prompt)dialogue.unshift({role:'user',content:prompt});
  if(!history.length)history=schema.messages(dialogue);
  const model=(exact&&c.model)||b?.model||a.model,provider=(exact&&c.provider)||b?.provider||events.findLast(e=>e.kind==='model')?.provider;
  return {level:exact?'session':'files',...p,model,provider,history,exact};
}
async function save(library,session,input){
  const item=candidate(input.record),a=item.record.artifact;
  if(input.existing){
    const saved=library.read(input.name);
    if(saved.name!==input.name)throw Error('Project changed.');
    update(library,session,saved,{candidates:[...(saved.candidates||[]),item]});
    return {name:saved.name,id:item.id};
  }
  const recovered=recover(item.record);
  if(recovered.level==='view')throw Error(recovered.reason);
  const {checkpoint:c,benchmark:b}=item.record;
  const {runtime,environment,model,provider,history,exact}=recovered;
  const tools=await types.prepare('workspace',recovered);
  tools.project.replace(a.files);
  const target=new Session({tools,model:session.model,temporary:true});
  if(exact&&c.tuning){
    const {repair,hints,every,sampling}=c.tuning;
    if(typeof repair==='boolean'&&typeof hints==='boolean'&&Number.isInteger(every)&&every>=0&&every<=48)
      target.tuning={repair,hints,every,sampling:require('./tuning').sampling(sampling)};
    if(typeof c.adaptive==='boolean')target.adaptive=c.adaptive;
  }
  target.environment=environment;
  target.runtime=runtime;
  target.options={editOnly:environment==='edit',...(exact&&typeof c.teach==='boolean'?{teach:c.teach}:{})};
  target.candidates=[item];
  target.history=history;
  const threads=target.temporary,t=threads.current;
  t.title=item.record.title.slice(0,80);
  t.parent={candidate:item.id,session:c?.id,benchmark:b?.source||b?.id,level:recovered.level};
  t.artifact=a;
  if(!runtime&&(c?.shell||b?.shell)){
    const shell=exact&&c.shell||b?.shell;
    if(shell){
      require('./shells').select(shell,tools.stack);
      t.commandMenu=shell;
    }
  }
  if(typeof model==='string'&&model.length<=512&&provider==='openrouter')t.connection={provider,id:model};
  if(typeof model==='string'&&model.length<=512&&provider==='local')t.connection={provider,id:model};
  if(!item.record.events.some(e=>e.kind==='task')&&history.some(m=>m.role==='user'))
    threads.append({kind:'task',text:history.find(m=>m.role==='user').content,at:item.record.events[0].at});
  for(const event of item.record.events)threads.append(event);
  threads.append({kind:'warning',at:Date.now(),text:exact?'Continued from a saved checkpoint. The original result is preserved.':
    'Continued from retained files. Earlier context was reconstructed from available dialogue.'});
  if(exact&&Array.isArray(c.notes))for(const pair of c.notes.slice(0,16))
    if(Array.isArray(pair)&&typeof pair[0]==='string'&&typeof pair[1]==='string')tools.notes?.set(pair[0].slice(0,64),pair[1].slice(0,800));
  // A recovered record cannot grant itself script access.
  if(exact&&['tdd','investigate','guided','agent','agent-scripts'].includes(c.strategy))
    t.requestedStrategy=c.strategy==='agent-scripts'?'agent':c.strategy;
  if(exact&&typeof c.verification?.text==='string')target.verification={ok:c.verification.ok===true,text:c.verification.text.slice(0,8000)};
  library.attach(target,input.name);
  return {name:target.name,id:item.id};
}
module.exports={options,update,list,save,recover};
