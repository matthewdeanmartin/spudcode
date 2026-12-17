'use strict';
// A later call in the same reply cannot have seen earlier results. Read-only
// probes still provide useful evidence for the next decision.
const probes=new Set(['list_files','read_file','search','use_skill','memory_load']);
const edits=new Set(['write_file','patch','apply_diff','apply_draft']);
class Batch {
  constructor(enabled){this.enabled=enabled}
  observe(id,name,result,checked,previouslyFailed){
    if(!this.enabled||this.reason)return;
    if(!result.ok)this.reason=name+' #'+id+' failed';
    else if(checked&&!checked.ok&&!['layout','scaffold','smoke'].includes(checked.gate))
      this.reason='checks failed after '+name+' #'+id;
    else if(previouslyFailed&&edits.has(name)&&!result.changed)
      this.reason=name+' #'+id+' left the failing files unchanged';
  }
  skip(name){
    if(!this.reason||probes.has(name))return;
    return 'Skipped because '+this.reason+'. Review results and request remaining work again if needed.';
  }
}
// Scope reuse to one reply and one saved snapshot. A repeated command may
// have side effects, so only these deterministic reads can share evidence.
class ReadBatch{
  constructor(limit){
    this.limit=limit;
    this.reads=0;
    this.cache=new Map();
    this.keys=new Set();
  }
  identify(name,args){
    const read=['list_files','read_file','search'].includes(name);
    const effective=name==='search'?{context:1,...args}:name==='read_file'?{raw:false,...args}:
      name==='list_files'?{descending:false,...args}:args;
    const key=JSON.stringify([name,Object.keys(effective).sort().map(k=>[k,effective[k]])]);
    this.keys.add(key);
    return read?key:null;
  }
  store(key,id,result){
    if(result.changed)this.cache.clear();
    if(key){
      this.reads++;
      if(result.ok)this.cache.set(key,id);
    }
  }
}
module.exports={Batch,ReadBatch};
