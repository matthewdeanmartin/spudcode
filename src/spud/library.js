'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID}=require('node:crypto');
const {digest}=require('./revisions');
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
    if(slug(data.name)!==slug(name)||data.version!==1)throw Error('Unsupported project');
    return data;
  }
  list(){
    if(!fs.existsSync(this.root))return [];
    const result=[];
    for(const f of fs.readdirSync(this.root)){
      if(!f.endsWith('.json'))continue;
      try{
        const {name,template,stack,updated}=this.read(f.slice(0,-5));
        result.push({name,template,stack,updated});
      }catch{result.push({name:f,invalid:true})}
    }
    return result.sort((a,b)=>b.updated-a.updated);
  }
  attach(session,name,prior){
    const {project,contract,stack}=session.tools;
    if(!project)throw Error('A project requires file access');
    const file=this.file(name);
    let token=prior?.token;
    if(prior){
      project.replace(prior.files);
      const history=session.revisions;
      history.items=prior.revisions.slice(-12).map(r=>{
        const p=new Project(project.dirs);
        p.replace(r.files);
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
    session.threads=new (require('./threads').Threads)(prior?.threads);
    const notes=session.tools.notes;
    const remember=()=>{
      session.threads.remember(session.history,version());
      if(notes)session.threads.current.notes=[...notes];
    };
    const resume=()=>{
      session.history=session.threads.resume(version());
      if(!notes)return;
      notes.clear();
      for(const [key,value] of (session.threads.current.notes||[]).slice(0,16)){
        if(typeof key==='string'&&key.length<=64&&typeof value==='string'&&value.length<=800)notes.set(key,value);
      }
    };
    if(prior)resume();
    session.changeThread=action=>{
      if(session.active||session.saveError)throw Error('Session busy or not saved');
      remember();
      session.threads.change(action);
      session.pending=null;
      resume();
      session.persist();
      if(session.saveError)throw Error(session.saveError);
    };
    fs.mkdirSync(this.root,{recursive:true,mode:0o700});
    function persist(){
      const temp=file+'.'+randomUUID()+'.tmp',next=randomUUID();
      remember();
      const payload={version:1,baseline:contract?.baseline?.files,name:name.trim(),stack,threads:session.threads,template:session.tools.chat?'session':contract?.id,updated:Date.now(),token:next,
        files:project.snapshot(),undo:session.undoId,revisions:session.revisions.items};
      const lock=file+'.lock';
      const fd=fs.openSync(lock,'wx',0o600);
      try{
        if(token?this.read(name).token!==token:fs.existsSync(file))throw Error('Project exists or changed in another window. Reopen or choose another name.');
        const body=JSON.stringify(payload);
        if(Buffer.byteLength(body)>32*1024*1024)throw Error('Project and conversation storage exceeds 32 MiB');
        fs.writeFileSync(temp,body,{flag:'wx',mode:0o600,flush:true});
        fs.renameSync(temp,file);
        token=next;
        session.saveError=null;
      }finally{fs.closeSync(fd);fs.unlinkSync(lock);if(fs.existsSync(temp))fs.unlinkSync(temp)}
    }
    if(!prior)persist.call(this);
    session.name=name.trim();
    session.persist=()=>{
      try{persist.call(this)}
      catch(e){session.saveError=e.message;session.emit('error',{text:'Autosave failed · '+e.message})}
    };
  }
}
module.exports={Library,slug};
