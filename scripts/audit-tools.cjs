'use strict';
// Aggregate errors without printing model arguments, paths or code.
const {archive}=require('../src/spud/archive');
const path=require('node:path');
// Replay just the argument validator against the project as it existed at the time.
// Never invoke a tool or execute a saved shell command.
function shadow(recordings){
  const {prepare}=require('../src/spud/arguments');
  const {schema}=require('../src/spud/tools');
  const counts={};
  const shapes={patch:['path','old_str','new_str'],write_file:['path','content'],run_gate:['gate'],apply_diff:['path','diff']};
  for(const r of recordings){
    const state={...r.initial};
    let req,known=!!r.initial;
    for(const e of r.events){
      if(['restore','edit'].includes(e.kind))known=false;
      if(e.kind==='request')req=e;
      if(e.kind!=='tool')continue;
      if(e.changed){
        if(typeof e.content!=='string')known=false;
        else state[e.target]=e.content;
      }
      if(e.ok||!known||!req?.args||req.id!==e.id||!Object.hasOwn(shapes,e.name))continue;
      const spec=schema(e.name,'',shapes[e.name]).function;
      const tools={project:{snapshot:()=>state},contract:{test:r.app==='kiosk'?'test/app.test.mjs':'tests/test_cli.py'}};
      try{
        const {notes}=prepare(req.args,spec,tools);
        if(notes.length)counts[e.name]=(counts[e.name]||0)+1;
      }catch{/* Missing evidence or ambiguous call. */}
    }
  }
  return counts;
}
function audit(recordings){
  const errors=new Map();
  let requests=0,argumentsRecorded=0;
  for(const {events} of recordings){
    let req;
    for(const e of events){
      if(e.kind==='request'){
        req=e;requests++;
        if(e.args!=null)argumentsRecorded++;
      }
      if(e.kind!=='tool'||!req||e.id!==req.id||e.ok)continue;
      const reason=[
        [/Missing string path/,'missing path'],[/Missing string content/,'missing content'],
        [/Missing string (old_str|new_str)/,'missing anchor or replacement'],
        [/Expected @@/,'missing hunk header'],[/old_str not found/,'stale anchor'],
        [/Choose layout, syntax or tests/,'unknown gate'],[/python: command not found/,'python missing'],
        [/Unexpected token|Expected object arguments|JSON at position/,'malformed argument JSON']
      ].find(([expr])=>expr.test(e.text));
      if(!reason)continue;
      const key=reason[1];
      const row=errors.get(key)||{reason:key,count:0,recorded:0};
      row.count++;
      if(req.args!=null)row.recorded++;
      errors.set(key,row);
    }
  }
  return {requests,argumentsRecorded,repairCandidates:shadow(recordings),errors:[...errors.values()]};
}
if(require.main===module){
  const a=archive(path.resolve(__dirname,'../.smallcode/benchmarks'));
  console.log(audit(a.list().map(r=>a.read(r.id))));
}
module.exports={audit,shadow};
