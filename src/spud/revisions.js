'use strict';
const {createHash}=require('node:crypto');

function digest(files){
  return createHash('sha256').update(JSON.stringify(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)))).digest('hex');
}
// Show a single replacement range per file, linear in the snapshot size.
function diff(before,after){
  const out=[];
  for(const name of new Set([...Object.keys(before),...Object.keys(after)])){
    if(before[name]===after[name])continue;
    const a=before[name]?.split('\n')||[],b=after[name]?.split('\n')||[];
    let start=0,end=0;
    while(start<a.length&&a[start]===b[start])start++;
    while(end<Math.min(a.length,b.length)-start&&a[a.length-end-1]===b[b.length-end-1])end++;
    out.push((!Object.hasOwn(before,name)?'Added ':!Object.hasOwn(after,name)?'Deleted ':'Changed ')+name+' @ '+(start+1));
    for(const line of a.slice(start,a.length-end))out.push('- '+line);
    for(const line of b.slice(start,b.length-end))out.push('+ '+line);
  }
  return out.join('\n')||'No changes';
}

// The browser harness uses an equality key containing source, never publish that key.
function version(files){
  const hash=digest(files);
  return /^[a-f0-9]{64}$/.test(hash)?hash.slice(0,12):undefined;
}
function changes(before,after){
  const files=[];
  for(const path of new Set([...Object.keys(before),...Object.keys(after)])){
    if(before[path]===after[path])continue;
    files.push({path,from:before[path]==null?null:Buffer.byteLength(before[path]),
      to:after[path]==null?null:Buffer.byteLength(after[path])});
  }
  return {files,before:version(before),after:version(after),diff:diff(before,after)};
}

class Revisions{
  constructor(project){
    this.project=project;
    this.items=[];
    this.seq=0;
    this.capture('Initial');
  }
  capture(label,verified=false){
    const files=Object.freeze(this.project.snapshot()),hash=digest(files);
    const last=this.items.at(-1);
    if(last?.hash===hash){
      if(verified)last.verified=true;
      return last;
    }
    const entry={id:++this.seq,files,hash,label,verified};
    this.items.push(entry);
    if(this.items.length>12)this.items.splice(this.items.findIndex(r=>r.id!==this.pin),1);
    return entry;
  }
  list(){return this.items.map(({id,label,verified})=>({id,label,verified}))}
  get(id){
    const item=this.items.find(r=>r.id===id);
    if(!item)throw Error('Revision unavailable');
    return item;
  }
  diff(id){return diff(this.get(id).files,this.project.snapshot())}
  restore(id){
    const r=this.get(id);
    this.capture('Before restore');
    this.project.replace(r.files);
    return this.capture('Restored #'+id);
  }
}
module.exports={Revisions,digest,diff,changes,version};
