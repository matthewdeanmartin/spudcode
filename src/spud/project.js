'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {replaceOnce}=require('../tools/edit');

function filename(name,dirs=[]) {
  const original=name;
  if(typeof name==='string'&&name.includes('/')){
    const parts=name.split('/');
    if(parts.length!==2||!dirs.includes(parts[0]))throw Object.assign(Error('Rejected path '+original+'. '+(dirs.length?
      'Use the project root or one of these directories: '+dirs.join(', '):'Flat project. Use a filename in the project root, without directories.')),{code:'layout'});
    name=parts[1];
  }
  if(typeof name!=='string'||!/^[A-Za-z0-9_][\w.-]{0,89}\.(?:py|js|mjs|cjs|html|css|rb|sh|bats|ps1|sql|txt|json|md|csv|tsv|toml)$/i.test(name)
    || /^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name))throw Error('Use a simple source filename without directories');
  return original;
}
class Project {
  #files=new Map();
  constructor(dirs=[]){
    if(!dirs.every(d=>['src','test','tests','bin','app','lib','queries'].includes(d)))throw Error('Unknown source directory');
    this.dirs=Object.freeze([...dirs]);
  }
  get names(){return [...this.#files.keys()]}
  snapshot(){return Object.fromEntries(this.#files)}
  read(name){
    if(!this.#files.has(filename(name,this.dirs)))throw Object.assign(Error('File absent. Available: '+(this.names.join(', ')||'(empty)')),{code:'absent'});
    return this.#files.get(name);
  }
  write(name,text){
    filename(name,this.dirs);
    if(typeof text!=='string'||Buffer.byteLength(text)>65536||text.includes('\0'))throw Error('Expected text up to 64 KiB');
    const old=this.#files.get(name);
    if(old===text)return false;
    if(old===undefined && (this.#files.size>=32||this.names.some(n=>n.toLowerCase()===name.toLowerCase())))
      throw Error('File count or case collision');
    if(Buffer.byteLength(JSON.stringify({...this.snapshot(),[name]:text}))>524288)throw Error('Project exceeds 512 KiB');
    this.#files.set(name,text);
    return true;
  }
  replace(files){
    const staged=new Project(this.dirs);
    for(const [name,body] of Object.entries(files))staged.write(name,body);
    this.#files=staged.#files;
  }
  patch(name,old_str,new_str){
    const edit=replaceOnce(this.read(name),old_str,new_str);
    if(edit.error)throw Error(edit.error);
    return this.write(name,edit.content);
  }
  // Only the operator supplies import names, directly under the launch directory.
  include(name){
    const full=path.resolve(filename(name));
    const stat=fs.lstatSync(full);
    if(!stat.isFile()||stat.nlink!==1||stat.size>65536)throw Error('Only single-link regular files up to 64 KiB');
    const fd=fs.openSync(full,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
    try{
      const opened=fs.fstatSync(fd);
      if(!opened.isFile()||stat.ino!==opened.ino||stat.dev!==opened.dev)throw Error('File changed');
      const bytes=Buffer.alloc(65537);
      const size=fs.readSync(fd,bytes);
      if(size>65536)throw Error('Input too large');
      this.write(name,new TextDecoder('utf8',{fatal:true}).decode(bytes.subarray(0,size)));
    }finally{fs.closeSync(fd)}
  }
  save(parent=process.cwd(),prefix='spud-export'){
    if(!this.names.length)throw Error('No files to export');
    if(!/^[\p{L}\p{N}_-]+$/u.test(prefix))throw Error('Invalid export name');
    const root=fs.mkdtempSync(path.join(path.resolve(parent),prefix+'-'));
    for(const dir of this.dirs)fs.mkdirSync(path.join(root,dir));
    for(const [name,content] of this.#files)
      fs.writeFileSync(path.join(root,filename(name,this.dirs)),content,{flag:'wx',mode:0o600});
    return root;
  }
}
module.exports={Project,filename};
