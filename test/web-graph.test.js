'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {execute,order}=require('../src/spud/graph');
test('graph rejects invalid topology and mismatched inputs',async()=>{
  const run=()=>({type:'file'});
  assert.throws(()=>order([{id:'a',needs:['a'],run}]),/cycle/);
  assert.throws(()=>order([{id:'a',needs:['b'],run}]),/Missing/);
  assert.throws(()=>order(['a','b'].map(id=>({id,writes:'revision',run}))),/writers/);
  await assert.rejects(execute([{id:'a',run},{id:'b',run,needs:['a'],types:{a:'score'}}]),/Expected/);
});
test('completed nodes replay once and evidence stays immutable',async()=>{
  const saved={},c=new AbortController();
  let calls=0;
  const nodes=[{id:'request',run(){calls++;return {type:'reply',text:'answer'}}},
    {id:'repair',needs:['request'],when:()=>false,run:()=>assert.fail()},
    {id:'finish',needs:['request','repair'],run({request,repair}){
      assert.equal(repair,null);assert.throws(()=>request.text='bad');return {type:'end'};
    }}];
  await assert.rejects(execute(nodes,{signal:c.signal,checkpoint:(id,data)=>{saved[id]=data;c.abort()}}));
  const r=await execute(nodes,{saved});
  assert.equal(calls,1);assert.equal(r.finish.type,'end');
});

const methods=require('../src/spud/web-methods');
test('acceptance skips passing starters and fixes gaps',async()=>{
  let edits=0;
  const ctx={goal:'double',examples:[[2,4]],check:()=>({ok:!!edits,text:'result'}),implement(){edits++}};
  assert.equal((await methods.run('acceptance',ctx)).ok,true);
  await methods.run('acceptance',ctx);
  assert.equal(edits,1);
});

test('behavior checks the button journey and reports a wrong result',async()=>{
  const checks='["qty=1","add","!result=1"]';
  const r=await methods.run('behavior',{checks,examples:[],check:()=>({ok:false,text:'button failed'}),
    implement(text){assert.match(text,/Given qty=1; When add; Then result=1/)}});
  assert.equal(r.ok,false);
});

test('contract joins valid and invalid cases and catches changed state after rejection',async()=>{
  const r=await methods.run('contract',{examples:[[4,4],[-1,null]],checks:'["qty=-1","add","!result=4"]',
    check:()=>({ok:false,text:'expected 4 got 3'}),implement(text){assert.match(text,/ordinary.*4,4.*exceptions.*-1,null/)}});
  assert.equal(r.ok,false);assert.match(r.text,/expected 4/);
});

test('characterization catches a previously passing example even if the total stays constant',async()=>{
  let changed=false;
  const r=await methods.run('characterize',{check:()=>({ok:false,text:'one passed',checks:[{name:'A',passed:!changed},{name:'B',passed:changed}]}),
    implement(){changed=true}});
  assert.match(r.text,/Lost passing checks A/);
});

test('cleanroom samples are independently derived and kept out of implementation',async()=>{
  const r=await methods.run('cleanroom',{goal:'double',examples:[[2,4]],sample:({goal})=>{assert.equal(goal,'double');return [[15,30]]},
    check:()=>({ok:true,text:'pass'}),implement(text){assert.doesNotMatch(text,/15|30/)},
    trial:cases=>({ok:false,text:JSON.stringify(cases)})});
  assert.match(r.text,/15,30/);assert.equal(r.ok,true);assert.match(r.text,/Decline/);
});
