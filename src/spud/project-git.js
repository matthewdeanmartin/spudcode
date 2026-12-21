'use strict';
const {execFile}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function managed(root,project){
  const key=hash(project.name);
  const branch='spudcode/'+key.slice(0,12),ref='refs/heads/'+branch;
  const home=path.join(root,'.managed-git'),dir=path.join(home,key+'.git');
  fs.mkdirSync(home,{recursive:true});
  function git(args,input='',cwd=dir,allowMissing=false){
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_|^SSH_ASKPASS/i.test(k)));
    Object.assign(env,{GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',
      GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never',GIT_ALLOW_PROTOCOL:'https',GIT_NO_REPLACE_OBJECTS:'1'});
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
  return {preview,head,ref,branch,git};
}
module.exports={managed};
