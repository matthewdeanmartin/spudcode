'use strict';
// Only read completed cohort outputs discovered under the managed benchmark root.
// The browser supplies opaque IDs, never filesystem paths.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {summary,dispatchFailed}=require('./metrics');
const key=r=>JSON.stringify([r.app,r.model,r.elapsedMs,r.originalScore??r.score,r.toolCalls]);
function archive(root){
  const cache=new Map();
  function list(){
    const rows=[];
    if(!fs.existsSync(root)||fs.lstatSync(root).isSymbolicLink())return rows;
    for(const dir of fs.readdirSync(root,{withFileTypes:true})){
      if(!dir.isDirectory()||!/^spud-(?:router|hunt(?:-(?:tools|all|bash|powershell|python|node))?|suite|cli-pair|shells|shell-(?:bash|powershell|python|node)|dating|kiosk|password|reader)-[\w-]+$/.test(dir.name))continue;
      const parent=path.join(root,dir.name);
      for(const entry of fs.readdirSync(parent,{withFileTypes:true})){
        if(!entry.isFile()||!entry.name.endsWith('.json'))continue;
        const file=path.join(parent,entry.name);
        try{
          const stat=fs.lstatSync(file);
          if(!stat.isFile()||stat.nlink!==1||stat.size>32*1024*1024)continue;
          const id='batch-'+crypto.createHash('sha256').update(dir.name+'/'+entry.name).digest('hex').slice(0,24);
          let item=cache.get(id);
          if(!item||item.mtime!==stat.mtimeMs){
            const r=require('../../bench/hunt').corrected(JSON.parse(fs.readFileSync(file,'utf8')));
            if(!r.model||!r.events?.length||!Array.isArray(r.details?.checks))continue;
            const app=r.app||(dir.name.startsWith('spud-router-')?'dating':null);
            if(!app)continue;
            const row=summary({...r,app,id,status:'finished',started:r.events[0].at});
            item={file,row,mtime:stat.mtimeMs,metrics:dispatchFailed(r)?null:require('./tool-metrics').report({...r,app,id})};
            cache.set(id,item);
          }
          rows.push(item.row);
        }catch{/* An active writer may still be flushing the JSON. */}
      }
    }
    return rows.sort((a,b)=>b.started-a.started);
  }
  function read(id){
    const row=list().find(r=>r.id===id);
    if(!row)throw Error('Recording unavailable');
    return {...require('../../bench/hunt').corrected(JSON.parse(fs.readFileSync(cache.get(id).file,'utf8'))),...row};
  }
  function link(rows){
    const ids=new Map(list().map(r=>[key(r),r]));
    return rows.map(r=>{
      const own=r.source==='My runs'&&!!r.evidence;
      const match=!own&&ids.get(key(r));
      const correction=match?.originalScore!==undefined?{originalScore:match.originalScore,score:match.score,hunt:match.hunt}:{};
      return {...r,hunt:r.hunt??match?.hunt,...correction,recording:match?.id||(own?r.id:undefined),
        evidence:match?.evidence||(own?r.evidence:r.id&&r.source!=='My runs'?'public':undefined)};
    });
  }
  return {list,read,link,tools:()=>list().map(row=>cache.get(row.id).metrics).filter(Boolean)};
}
module.exports={archive};
