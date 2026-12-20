'use strict';
// Only read completed cohort outputs discovered under the managed benchmark root.
// The browser supplies opaque IDs, never filesystem paths.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {summary,dispatchFailed}=require('./metrics');
const key=r=>JSON.stringify([r.app,r.model,r.elapsedMs,r.originalScore??r.score,r.toolCalls]);
function archive(root){
  const cache=new Map();
  function list(include){
    const rows=[];
    if(!fs.existsSync(root)||fs.lstatSync(root).isSymbolicLink())return rows;
    for(const dir of fs.readdirSync(root,{withFileTypes:true})){
      if(!dir.isDirectory()||!/^spud-(?:applets|router|hunt(?:-(?:tools|all|bash|powershell|python|node))?|suite|cli-pair|shells|shell-(?:bash|powershell|python|node)|dating|kiosk|password|reader)-[\w-]+$/.test(dir.name))continue;
      const parent=path.join(root,dir.name);
      for(const entry of fs.readdirSync(parent,{withFileTypes:true})){
        if(!entry.isFile()||!entry.name.endsWith('.json')||include&&!include(entry.name,dir.name))continue;
        const file=path.join(parent,entry.name);
        try{
          const stat=fs.lstatSync(file);
          if(!stat.isFile()||stat.nlink!==1||stat.size>32*1024*1024)continue;
          const id='batch-'+crypto.createHash('sha256').update(dir.name+'/'+entry.name).digest('hex').slice(0,24);
          let item=cache.get(id);
          const review=dir.name.startsWith('spud-applets-')&&fs.existsSync(file+'.review');
          if(!item||item.mtime!==stat.mtimeMs||item.review!==review){
            const r=require('../../bench/hunt').corrected(require('../../bench/applet-review').read(file));
            // The nine-point dashboard cannot compare Lot Desk's 21/39-check rubrics.
            if(/^lot-(desk|returns|returns-repair)-v\d+/.test(r.rubric))continue;
            if(!r.model||!r.events?.length||!Array.isArray(r.details?.checks))continue;
            const app=r.app||(dir.name.startsWith('spud-router-')?'dating':null);
            if(!app)continue;
            const row=summary({...r,app,id,campaign:require('./inventory').campaignOf(dir.name,r),status:'finished',started:r.events[0].at});
            item={file,row,review,mtime:stat.mtimeMs,metrics:dispatchFailed(r)?null:require('./tool-metrics').report({...r,app,id})};
            cache.set(id,item);
          }
          rows.push(item.row);
        }catch{/* An active writer may still be flushing the JSON. */}
      }
    }
    return rows.sort((a,b)=>b.started-a.started);
  }
  function read(id){
    const file=cache.get(id)?.file;
    const row=list(file?(name,dir)=>path.join(root,dir,name)===file:undefined).find(r=>r.id===id);
    if(!row)throw Error('Recording unavailable');
    return {...require('../../bench/hunt').corrected(require('../../bench/applet-review').read(cache.get(id).file)),...row};
  }
  function link(rows){
    const rowsById=list();
    const ids=new Map(rowsById.map(r=>[key(r),r]));
    const failed=new Map(rowsById.filter(dispatchFailed).map(r=>[key({...r,score:r.partialScore??r.score}),r]));
    return rows.map(r=>{
      const own=!!r.evidence&&(r.source==='My runs'||!r.source);
      const match=!own&&(ids.get(key(r))||(dispatchFailed(r)&&failed.get(key(r))));
      const correction=match?.originalScore!==undefined?{originalScore:match.originalScore,score:match.score,hunt:match.hunt}:{};
      return {...r,target:match?.target??r.target,hasArtifact:match?.hasArtifact??r.hasArtifact,campaign:r.campaign||match?.campaign,hunt:r.hunt??match?.hunt,...correction,recording:match?.id||(own?r.id:undefined),
        evidence:match?.evidence||(own?r.evidence:r.id&&r.source!=='My runs'?'public':undefined)};
    });
  }
  return {list,read,link,tools:()=>list().map(row=>cache.get(row.id).metrics).filter(Boolean)};
}
module.exports={archive};
