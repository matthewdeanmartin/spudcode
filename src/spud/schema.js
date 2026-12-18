'use strict';
// Storage schema versions are independent of thread.version (a file digest).
const {randomUUID}=require('node:crypto');
function check(data,type,field='schemaVersion'){
  const version=data?.[field]??1;
  if(!data||typeof data!=='object'||Array.isArray(data)||![1,2].includes(version))
    throw Error('Unsupported '+type+' version '+version+'. Update SpudCode before opening this file.');
  return version;
}
function messages(rows){
  return (Array.isArray(rows)?rows:[]).filter(m=>['user','assistant'].includes(m?.role)&&typeof m.content==='string')
    .slice(-6).map(({role,content})=>({role,content:content.slice(-2048)}));
}
function checkpoint(history,extra={}){
  return {...extra,schemaVersion:2,history:messages(history)};
}
function artifact(a){
  if(!a)return;
  check(a,'artifact');
  return {...a,schemaVersion:2};
}
function recording(r){
  check(r,'recording');
  if(r.format&&!['spud-session-v1','spud-session-v2'].includes(r.format))throw Error('Unsupported recording format');
  if(r.benchmark)check(r.benchmark,'benchmark');
  if(r.checkpoint)check(r.checkpoint,'checkpoint');
  return {...r,schemaVersion:2,artifact:artifact(r.artifact),
    benchmark:r.benchmark&&{...r.benchmark,schemaVersion:2},
    ...(r.checkpoint?{checkpoint:checkpoint(r.checkpoint.history,r.checkpoint)}:{})};
}
function project(p){
  const version=check(p,'project','version');
  if(version===1&&!p.threads)p={...p,threads:new (require('./threads').Threads)()};
  if(!p.threads?.items||!Array.isArray(p.threads.items))throw Error('Invalid project sessions');
  if(version===2&&!['browser','docker','edit','conversation','auto'].includes(p.environment))throw Error('Unknown execution environment');
  const last=p.threads.items.map(t=>t.artifact).filter(Boolean).sort((a,b)=>(b.at||0)-(a.at||0))[0];
  const environment=p.environment||(p.template==='session'?'conversation':p.options?.editOnly||last?.execution==='Edit only'?'edit':'docker');
  if(environment==='browser'&&!p.runtime)throw Error('Browser runtime missing');
  const items=p.threads.items.map(t=>{
    check(t,'session');
    if(t.checkpoint)check(t.checkpoint,'checkpoint');
    return {...t,schemaVersion:2,history:messages(t.history),artifact:artifact(t.artifact)};
  });
  return {...p,version:2,environment,options:{...p.options,editOnly:environment==='edit'},templateVersion:p.templateVersion??1,threads:{...p.threads,items},
    candidates:(p.candidates||[]).map(c=>{
      check(c,'candidate');
      return {...c,schemaVersion:2,record:recording(c.record)};
    })};
}
function capture(session,t={}){
  const {digest}=require('./revisions');
  const files=session.tools.project?.snapshot();
  return checkpoint(session.history,{id:t.uid||randomUUID(),parent:t.parent,project:session.name,
    teach:!!session.tools.teach,environment:session.environment||'docker',runtime:session.runtime,template:session.tools.contract?.id,
    filesHash:files&&digest(files),strategy:session.strategy,verification:session.verification,
    model:session.model?.id,provider:session.model?.provider||'local',shell:session.tools.shell,
    tuning:session.tuning,adaptive:session.adaptive,notes:t.notes});
}
module.exports={check,messages,checkpoint,artifact,recording,project,capture};
