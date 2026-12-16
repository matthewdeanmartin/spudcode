'use strict';
// Aggregate errors without printing model arguments, paths or code.
const {archive}=require('../src/spud/archive');
const path=require('node:path');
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
  return {requests,argumentsRecorded,errors:[...errors.values()]};
}
if(require.main===module){
  const a=archive(path.resolve(__dirname,'../.smallcode/benchmarks'));
  console.log(audit(a.list().map(r=>a.read(r.id))));
}
module.exports={audit};
