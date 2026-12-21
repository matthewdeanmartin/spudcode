'use strict';
// Graphs are internal, versioned definitions. Evidence is JSON data.
function freeze(value){
  if(value&&typeof value==='object'){
    for(const child of Object.values(value))freeze(child);
    Object.freeze(value);
  }
  return value;
}
function order(nodes){
  const all=new Map(),writes=new Set(),path=new Set(),done=new Set(),sorted=[];
  for(const n of nodes){
    if(!/^[a-z][-a-z0-9]*$/.test(n.id)||all.has(n.id)||typeof n.run!=='function')throw Error('Invalid graph node');
    if(n.writes&&writes.has(n.writes))throw Error('Concurrent writers to '+n.writes);
    if(n.writes)writes.add(n.writes);
    all.set(n.id,n);
  }
  function visit(id){
    if(done.has(id))return;
    if(path.has(id))throw Error('Workflow cycle at '+id);
    const node=all.get(id);
    if(!node)throw Error('Missing prerequisite '+id);
    path.add(id);
    for(const key of node.needs||[])visit(key);
    path.delete(id);done.add(id);sorted.push(node);
  }
  for(const n of nodes)visit(n.id);
  return sorted;
}
async function execute(nodes,{signal,trace=()=>{},saved={},checkpoint=()=>{}}={}){
  const outputs=new Map();
  for(const n of order(nodes)){
    signal?.throwIfAborted();
    const inputs=Object.freeze(Object.fromEntries((n.needs||[]).map(k=>[k,outputs.get(k)])));
    for(const [key,type] of Object.entries(n.types||{}))
      if(inputs[key]?.type!==type)throw Error('Expected '+type+' from '+key);
    if(n.when&&!n.when(inputs)){
      trace(n.id,'skipped');outputs.set(n.id,null);continue;
    }
    const replay=Object.hasOwn(saved,n.id);
    trace(n.id,replay?'replayed':'started');
    const timeout=AbortSignal.timeout(n.ms||900000);
    const abort=signal?AbortSignal.any([signal,timeout]):timeout;
    let result;
    if(replay)result=saved[n.id];
    else{
      const stopped=new Promise((_,reject)=>abort.addEventListener('abort',()=>reject(abort.reason),{once:true}));
      result=await Promise.race([n.run(inputs,abort),stopped]);
    }
    abort.throwIfAborted();
    if(!result||typeof result.type!=='string'||n.output&&result.type!==n.output)throw Error('Invalid evidence for '+n.id);
    const evidence=freeze(structuredClone(result));
    outputs.set(n.id,evidence);
    if(!replay)await checkpoint(n.id,evidence);
    trace(n.id,'done',evidence);
  }
  return Object.fromEntries(outputs);
}
module.exports={execute,order};
