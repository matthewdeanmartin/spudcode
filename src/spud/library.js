'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID}=require('node:crypto');
const {digest}=require('./revisions');
const schema=require('./schema');
const {Project}=require('./project');
function slug(name){
  if(typeof name!=='string'||!/^\p{L}[\p{L}\p{N} _-]{0,59}$/u.test(name.trim())||/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name.trim()))
    throw Error('Use a name starting with a letter, up to 60 letters, digits, spaces, underscores or hyphens.');
  return name.trim().normalize('NFC').toLowerCase().replace(/ +/g,'-');
}
class Library{
  constructor(root=path.join(os.homedir(),'.spudcode','projects')){this.root=root}
  file(name){return path.join(this.root,slug(name)+'.json')}
  read(name){
    const f=this.file(name),s=fs.lstatSync(f);
    if(!s.isFile()||s.nlink!==1||s.size>32*1024*1024)throw Error('Invalid project file');
    const data=JSON.parse(fs.readFileSync(f,'utf8'));
    if(slug(data.name)!==slug(name))throw Error('Unsupported project');
    return schema.project(data);
  }
  *entries(){
    if(!fs.existsSync(this.root))return;
    for(const f of fs.readdirSync(this.root)){
      if(!f.endsWith('.json'))continue;
      try{
        yield this.read(f.slice(0,-5));
      }catch{yield {name:f,invalid:true}}
    }
  }
  list(){
    return Array.from(this.entries(),({name,template,stack,updated,invalid,environment})=>
      invalid?{name,invalid}:{name,template,stack,updated,environment}).sort((a,b)=>b.updated-a.updated);
  }
  recent(limit=12){
    const rows=[];
    for(const p of this.entries()){
      if(p.invalid)continue;
      for(const t of p.threads?.items||[]){
        if(!t.events.length||t.archived)continue;
        rows.push({name:p.name,active:t.id,title:t.title,at:t.events.at(-1).at,count:t.events.length,artifact:!!t.artifact});
      }
    }
    return rows.sort((a,b)=>b.at-a.at).slice(0,limit);
  }
  write(name,payload,token,jobId){
    const file=this.file(name),temp=file+'.'+randomUUID()+'.tmp',next=randomUUID();
    payload=schema.project({...payload,token:next,updated:Date.now()});
    const lock=file+'.lock';
    const fd=fs.openSync(lock,'wx',0o600);
    try{
      const lease=file+'.job';
      if((fs.existsSync(lease)?fs.readFileSync(lease,'utf8'):undefined)!==jobId)
        throw Error('Project reserved by a background job. Reopen when it finishes.');
      if(token?this.read(name).token!==token:fs.existsSync(file))throw Error('Project exists or changed in another window. Reopen or choose another name.');
      const body=JSON.stringify(payload);
      if(Buffer.byteLength(body)>32*1024*1024)throw Error('Project and conversation storage exceeds 32 MiB');
      fs.writeFileSync(temp,body,{flag:'wx',mode:0o600,flush:true});
      fs.renameSync(temp,file);
      return next;
    }finally{fs.closeSync(fd);fs.unlinkSync(lock);if(fs.existsSync(temp))fs.unlinkSync(temp)}
  }
  attach(session,name,prior){
    const {project,contract,stack}=session.tools;
    if(!project)throw Error('A project requires file access');
    let token=prior?.token;
    session.environment=prior?.environment||session.environment||(session.tools.chat?'conversation':session.tools.worker?'docker':'edit');
    session.runtime=prior?.runtime||session.runtime||session.tools.runtime;
    session.templateVersion=prior?.templateVersion||1;
    session.options=prior?.options||session.options||{};
    if(session.environment==='edit')session.options.editOnly=true;
    session.candidates=prior?.candidates||session.candidates||[];
    if(session.options.teach!=null)session.tools.teach=session.options.teach;
    // A development reload may need new persistence handlers for an existing
    // live session. Keep its unsaved state and original conflict token intact.
    const rebind=prior&&session.name===name&&session.threads;
    if(prior&&!rebind){
      project.replace(prior.files);
      const history=session.revisions;
      history.items=prior.revisions.slice(-12).map(r=>{
        if(session.runtime)require('../../ui/applets').create(session.runtime.task,session.runtime.target,r.files,session.runtime.spec);
        else new Project(project.dirs).replace(r.files);
        if(!Number.isSafeInteger(r.id))throw Error('Invalid revision');
        return {...r,hash:digest(r.files)};
      });
      // Keep the starter that this project was created with across template upgrades.
      if(contract?.baseline){
        const original=prior.baseline||history.items.find(r=>r.id===1)?.files;
        if(original){
          const validated=new Project(project.dirs);
          validated.replace(original);
          contract.baseline.files=validated.snapshot();
        }
      }
      history.seq=Math.max(0,...history.items.map(r=>r.id));
      history.capture('Reopened');
      if(history.items.some(r=>r.id===prior.undo))session.undoId=prior.undo;
    }
    const version=()=>digest(project.snapshot());
    const threads=rebind||(!prior&&session.temporary)||new (require('./threads').Threads)(prior?.threads);
    const notes=session.tools.notes;
    const remember=()=>{
      threads.remember(session.history,version());
      if(notes)threads.current.notes=[...notes];
      const t=threads.current;
      t.uid||=randomUUID();
      t.checkpoint={...schema.capture(session,t),project:name.trim()};
    };
    const resume=()=>{
      session.history=threads.resume(version());
      const saved=threads.current.checkpoint;
      session.verification=saved?.verification;
      if(saved?.tuning&&threads.current.parent){
        session.tuning=saved.tuning;
        session.adaptive=saved.adaptive;
      }
      if(session.tools.setShell&&threads.current.commandMenu)session.tools.setShell(threads.current.commandMenu);
      if(threads.current.requestedStrategy==='tdd'&&session.supportsTdd){
        session.setStrategy('tdd');delete threads.current.requestedStrategy;
      }else if(threads.current.requestedStrategy==='investigate'&&session.canInvestigate){
        session.setStrategy('investigate');delete threads.current.requestedStrategy;
      }else if(saved?.strategy==='tdd'&&session.supportsTdd||saved?.strategy==='investigate'&&session.canInvestigate||saved?.strategy==='guided')session.setStrategy(saved.strategy);
      else if(!saved&&session.runtime?.task==='custom')session.setStrategy(session.options.workflow||'guided');
      if(!notes)return;
      notes.clear();
      for(const [key,value] of (threads.current.notes||[]).slice(0,16)){
        if(typeof key==='string'&&key.length<=64&&typeof value==='string'&&value.length<=800)notes.set(key,value);
      }
    };
    if(prior&&!rebind)resume();
    const changeThread=action=>{
      if(session.active||session.saveError)throw Error('Session busy or not saved');
      remember();
      threads.change(action);
      session.pending=null;
      resume();
      session.persist();
      if(session.saveError)throw Error(session.saveError);
    };
    fs.mkdirSync(this.root,{recursive:true,mode:0o700});
    function persist(){
      remember();
      const payload={version:2,environment:session.environment,runtime:session.runtime,templateVersion:session.templateVersion,baseline:contract?.baseline?.files,name:name.trim(),stack,threads,template:session.tools.chat?'session':session.runtime?require('./project-types').templateId(session.runtime):contract?.id,options:session.options,candidates:session.candidates,
        files:project.snapshot(),undo:session.undoId,revisions:session.revisions.items};
      token=this.write(name,payload,token,session.jobId);
      session.saveError=null;
    }
    if(!prior)persist.call(this);
    session.threads=threads;
    session.temporary=null;
    session.changeThread=changeThread;
    session.importTranscript=data=>{
      if(session.active||session.saveError)throw Error('Session busy or not saved');
      if(!['spud-session-v1','spud-session-v2'].includes(data?.format)||!Array.isArray(data.events)||!data.events.length)
        throw Error('Choose an exported session X-ray JSON.');
      const title=threads.title(data.title);
      const strings=['text','reason','name','target','stage','shell','from','to'];
      for(const e of data.events){
        if(!Number.isFinite(e?.at)||typeof e.kind!=='string'||!/^[a-z_]{1,32}$/.test(e.kind)||
          strings.some(k=>e[k]!=null&&typeof e[k]!=='string')||
          (e.kind==='model'&&typeof e.id!=='string')||(e.kind==='stop'&&typeof e.reason!=='string')||
          (e.kind==='usage'&&[e.input,e.output,e.ms].some(n=>n!=null&&!Number.isFinite(n))))
          throw Error('Invalid session event.');
      }
      remember();
      const previous=threads.active;
      threads.create(title);
      try{
        // Imported traces are display data only. Never replay messages or tools.
        for(const e of data.events)threads.append(e);
        session.history=[];
        notes?.clear();
        session.emit('warning',{text:'Imported transcript. Files are unchanged. Model context starts fresh.'});
        persist.call(this);
        session.pending=null;
      }catch(e){
        threads.items.pop();
        threads.active=previous;
        resume();
        throw e;
      }
    };
    session.name=name.trim();
    session.diskToken=()=>token;
    session.updateMetadata=changes=>{
      if(session.active||session.detached||session.saveError)throw Error('Project busy or not saved');
      const previous={environment:session.environment,options:session.options,candidates:session.candidates,runtime:session.runtime};
      const checkpoint=threads.current.checkpoint;
      try{Object.assign(session,changes);persist.call(this)}
      catch(e){Object.assign(session,previous);threads.current.checkpoint=checkpoint;throw e}
      if(session.options.teach!=null)session.tools.teach=session.options.teach;
    };
    session.persist=()=>{
      try{persist.call(this)}
      catch(e){session.saveError=e.message;session.emit('error',{text:'Autosave failed · '+e.message})}
    };
  }
}
module.exports={Library,slug};
