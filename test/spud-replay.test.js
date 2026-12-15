'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {applyDiff}=require('../src/spud/edits');
test('offer a strict diff after an exact edit fails',async()=>{
  const tools=await toolbox({mode:'workspace'});
  tools.project.write('a.py','one\ntwo\n');
  const action=(name,args)=>({tool_calls:[{id:'a',function:{name,arguments:JSON.stringify({path:'a.py',...args})}}]});
  let offered=[];
  const script=[action('patch',{old_str:'wrong',new_str:'two'}),action('apply_diff',{diff:'@@ -1,2 +1,2 @@\n one\n-two\n+three'}),{content:'done'}];
  const model={connect:async()=>'demo',chat:async(_,schemas)=>{
    offered.push(schemas.some(s=>s.function.name==='apply_diff'));
    return {message:script.shift()};
  }};
  const events=[];
  await new Session({tools,model,record:true,sink:e=>events.push(e)}).run('edit');
  assert.deepEqual(offered,[false,true,true]);
  assert.equal(tools.project.read('a.py'),'one\nthree\n');
  assert.ok(events.some(e=>e.kind==='recommendation'&&e.text.includes('write_file')));
  assert.throws(()=>applyDiff('first\nsecond','@@ -1 +1 @@\n-first\n+new\n@@ -2 +2 @@\n-other\n+bad'));
});
test('public recordings match the committed results and contain only public fields',()=>{
  const runs=require('../ui/runs.json'),data=require('../bench/results/spud-s9.json');
  assert.equal(runs.length,30);
  const keys=new Set(['kind','at','turn','input','output','name','target','ok','changed','ms','issue','stage']);
  for(const r of runs){
    const summary=data[r.id.split('-')[0]].find(x=>x.model===r.model);
    assert.equal(r.score,summary.score);
    assert.equal(r.elapsedMs,summary.elapsedMs);
    for(const e of r.events)assert.ok(Object.keys(e).every(k=>keys.has(k)));
    assert.doesNotMatch(JSON.stringify(r),/sk-or-|[a-z]:\\\\|\/tmp\/|Bearer |@/i);
  }
});
