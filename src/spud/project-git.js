'use strict';
const {execFile}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function managed(root,project,testRemote){
  const key=hash(project.name);
  const branch='spudcode/'+key.slice(0,12),ref='refs/heads/'+branch;
  const home=path.join(root,'.managed-git'),dir=path.join(home,key+'.git');
  fs.mkdirSync(home,{recursive:true});
  function git(args,input='',cwd=dir,allowMissing=false){
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_|^SSH_ASKPASS/i.test(k)));
    Object.assign(env,{GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',
      GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never',GIT_ALLOW_PROTOCOL:testRemote?'file':'https',GIT_NO_REPLACE_OBJECTS:'1'});
    return new Promise((resolve,reject)=>{
      const proc=execFile('git',['-c','core.hooksPath='+path.join(home,'disabled'),'-c','protocol.ext.allow=never',
        '-c','core.attributesFile='+env.GIT_CONFIG_GLOBAL,'-c','http.followRedirects=false',...args],
        {windowsHide:true,cwd,env,timeout:30000,maxBuffer:2097152},(err,stdout,stderr)=>{
          if(err&&!(allowMissing&&err.code===1))return reject(Error(err.code==='ENOENT'?'Git unavailable. Download a source ZIP.':stderr.trim().slice(0,500)||'Git operation failed.'));
          resolve(stdout);
        });
      proc.stdin.on('error',()=>{});proc.stdin.end(input);
    });
  }
  async function head(){
    if(!fs.existsSync(dir))await git(['init','--bare','--template=',dir],'',home);
    return (await git(['rev-parse','--verify','--quiet',ref],'',dir,true)).trim();
  }
  async function preview(paths){
    if(!Array.isArray(paths)||!paths.length||paths.length>256)throw Error('Choose source files.');
    const files={};
    for(const p of paths){
      if(typeof p!=='string'||!Object.hasOwn(project.files,p)||!p.split('/').every(s=>/^[a-z0-9_-][\w.-]*$/i.test(s)&&!s.endsWith('.'))||
        /^(?:__proto__|constructor|prototype)$/.test(p))throw Error('Unsupported project path.');
      files[p]=project.files[p];
    }
    const parent=await head(),before={};
    if(parent){
      const names=(await git(['ls-tree','-r','--name-only','-z',parent])).split('\0').filter(Boolean);
      for(const name of names)before[name]=await git(['cat-file','blob',parent+':'+name]);
    }
    const review=require('./static-review').scan(files);
    const diff=require('./revisions').diff(before,files);
    return {branch,parent,diff,review,paths:Object.keys(files),token:hash(JSON.stringify([parent,files]))};
  }
  async function commit({paths,token,message}){
    const r=await preview(paths);
    if(r.token!==token)throw Error('Snapshot changed. Review again.');
    if(r.diff==='No changes'||r.review.blocked)throw Error('No changes or blocked files.');
    if(typeof message!=='string'||!message.trim()||message.length>300)throw Error('Enter a short commit message.');
    const tree=new Map();
    for(const file of r.paths){
      const parts=file.split('/'),base=parts.pop();
      let node=tree;
      for(const part of parts){
        if(!node.has(part))node.set(part,new Map());
        node=node.get(part);
        if(!(node instanceof Map))throw Error('Overlapping paths');
      }
      if(node.has(base))throw Error('Overlapping paths');
      node.set(base,(await git(['hash-object','-w','--no-filters','--stdin'],project.files[file])).trim());
    }
    async function write(entries){
      let lines='';
      for(const [name,value] of entries){
        const descriptor=value instanceof Map?'040000 tree '+await write(value):'100644 blob '+value;
        lines+=descriptor+'\t'+name+'\0';
      }
      return (await git(['mktree','-z'],lines)).trim();
    }
    const id=(await git(['-c','user.name=SpudCode','-c','user.email=spudcode@localhost','commit-tree',await write(tree),
      ...(r.parent?['-p',r.parent]:[])],message.trim()+'\n')).trim();
    await git(['update-ref',ref,id,r.parent||'']);
    return {id,branch};
  }
  async function push({remote,id}){
    if(!id||await head()!==id)throw Error('Branch changed. Review the latest commit.');
    if(!testRemote){
      const url=new URL(remote);
      if(typeof remote!=='string'||!remote.startsWith('https://')||url.username||url.password||url.search||url.hash||
        !/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?\/[\w./-]+$/i.test(remote))throw Error('Use a credential-free HTTPS repository address.');
    }
    const credentials=process.platform==='win32'?['-c','credential.helper=manager']:[];
    await git([...credentials,'push','--no-verify','--no-recurse-submodules','--',testRemote||remote,id+':'+ref]);
    return {id,branch};
  }
  return {preview,head,ref,branch,commit,push};
}
module.exports={managed};
