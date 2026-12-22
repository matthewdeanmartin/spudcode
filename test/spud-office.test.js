'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {suites,gradeFunction}=require('../bench/office/web/run');
const {create,toolbox}=require('../ui/applets');

test('data applets expose a read-only library guide only to data projects',async()=>{
  const tools=toolbox(create('data','site'));
  const path='vendor/spud-data.js';
  const guide=await tools.execute('read_file',{path});
  assert.match(guide.text,/D\.start\(calculate, onLoad\)/);
  assert.match(guide.text,/weights\.flat\(\)/);
  await assert.rejects(tools.execute('write_file',{path,content:'overwrite'}));
  for(const path of ['style.css','index.html']){
    await assert.rejects(tools.execute('write_file',{path,content:'overwrite'}),/Only app.js/);
    await assert.rejects(tools.execute('patch',{path,old_str:'a',new_str:'b'}),/Only app.js/);
  }
  assert.match(tools.brief,/Editable files: app.js\./);
  await assert.rejects(toolbox(create('meeting','web')).execute('read_file',{path}));
});

test('office catalog has two distinct 50-task progressions',()=>{
  const ids=new Set();
  for(const tasks of [suites.functions,suites.sites]){
    assert.equal(tasks.length,50);
    for(const [i,t] of tasks.entries()){
      assert.equal(t.level,Math.floor(i/10)+1);
      assert.match(t.id,/^[a-z0-9-]+$/);
      assert(!ids.has(t.id));ids.add(t.id);
      if(t.cases){
        assert.equal(t.cases.length,9);
        assert.equal(new Set(t.cases.map(([x])=>JSON.stringify(x))).size,9,t.id);
        assert.ok(new Set(t.cases.map(([,x])=>JSON.stringify(x))).size>=3,t.id);
        create('custom','web',undefined,{prompt:t.prompt,examples:t.cases.slice(0,1)});
        for(const [x,y] of t.cases){
          assert.deepEqual(t.solve(structuredClone(x)),y);
          assert.deepEqual(JSON.parse(JSON.stringify(y)),y,t.id);
        }
      }else{
        assert.equal(t.journey.length,6);
        const [request,example,controls]=t.prompt.split('\n\n');
        assert.ok(request.endsWith('.'),t.id);
        assert.ok(example.includes(JSON.stringify(t.journey[0].result)),t.id);
        assert.ok(example.includes(JSON.stringify(t.followup.result)),t.id);
        assert.notDeepEqual(t.followup.actions,t.journey[1].actions,t.id);
        assert.doesNotMatch(t.prompt,/Public steps|\{"actions"|undefined/);
        for(const id of Object.keys(t.controls))assert.ok(controls.includes('ID "'+id+'"'),t.id);
        for(const [id,values] of Object.entries(t.requiredOptions)){
          assert.equal(t.controls[id],'select');
          for(const value of values)assert.ok(request.includes(value),t.id+' omits '+value);
        }
        for(const s of [...t.journey,t.followup])for(const a of s.actions){
          const [id,key]=a.id.split(':');
          assert.ok(Object.hasOwn(t.controls,id),t.id+' '+id);
          assert.equal(a.value===undefined,t.controls[id]==='button'||key==='Enter');
        }
      }
    }
  }
});
test('office reference spot checks cover tie breaks, cycles, caps and wrapped weeks',()=>{
  const solve=(id,input)=>suites.functions.find(t=>t.id===id).solve(input);
  assert.deepEqual(solve('change-percent',[[['X',0]],[['X',1]]]),[['X',null]]);
  assert.deepEqual(solve('room-assignment',[[2,4],[0,2],[1,4]]),[1,1,2]);
  assert.deepEqual(solve('proportional',[1,1,1]),[34,33,33]);
  assert.deepEqual(solve('chargebacks',[['A',1],['B',2],['A',1],['A',-1]]),[['B',2],['A',1]]);
  assert.deepEqual(solve('weekly-hours',[0,14,[0]]),[30,38]);
  assert.deepEqual(solve('batch-discount',[2,2,2,5]),11);
  assert.deepEqual(solve('blocked-jobs',['AB','BA','BC','DE']),['A','B','C']);
  assert.equal(solve('project-orders',['AC','BC']),2);
  assert.equal(solve('optimal-boxes',[2,5,4,7,1,3,8]),3);
});
test('invalid worker results fail in isolation and starter files get no points',async()=>{
  const task=suites.functions[0];
  let n=0;
  const checks=await gradeFunction(task,{'app.js':'changed'},async({inputs})=>{
    if(n++===0)throw Error('bad data');
    return [task.solve(inputs[0])];
  });
  assert.equal(checks.filter(c=>c.passed).length,8);
  const initial=create('custom','web',undefined,{prompt:task.prompt,examples:[task.cases[0]]});
  assert.ok((await gradeFunction(task,initial.project.snapshot())).every(c=>!c.passed));
});

test('installed office benchmarks restrict tools and accept the longer website budget',async t=>{
  const fs=require('node:fs'),path=require('node:path');
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'office-suite-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const {Benchmarks}=require('../src/spud/benchmarks');
  const bench=new Benchmarks(root,async()=>({score:0}));
  const start=extra=>bench.start('http://127.0.0.1:8080/v1',{model:'test',app:'office-shift-planner',mode:'applet',shell:'tools',seconds:300,...extra});
  for(const opts of [{seconds:1801},{shell:'powershell'},{app:'office-cash-low'},{app:'office-fiction'}])assert.throws(()=>start(opts));
  const hosted={provider:'openrouter',forModel:id=>({id,provider:'openrouter'})};
  assert.throws(()=>bench.start('',{model:'test',app:'office-shift-planner',mode:'applet',shell:'tools',seconds:301},hosted),/300 seconds/);
  const {id}=start({shell:'bash'});
  await bench.done;
  assert.equal(bench.read(id).shell,'bash');
  assert.equal(bench.read(id).seconds,300);
  assert.equal(require('../bench/office/web/catalog').catalog.length,131);
});
