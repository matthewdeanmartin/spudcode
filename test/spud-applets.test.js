'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os'),path=require('node:path');
const {models,controls}=require('../bench/double-potato.json');
const {plan,run}=require('../bench/applets');
const {create,catalog,toolbox,tasks}=require('../ui/applets');
const {grade}=require('../bench/applet-grader');
const {Benchmarks}=require('../src/spud/benchmarks');
const {studio}=require('../src/spud/applet-web');
const meeting=([p,m,r])=>p<1||m<0||r<0?-1:Math.round(p*m*r/60);

test('First Date has an independent single-guess contract',async()=>{
  const run=([f,c])=>[f,c].every(n=>Number.isInteger(n)&&n>=0)&&f+c<=8?(Math.log(1+f)+Math.log(1+c)).toFixed(3):'INVALID';
  assert.ok((await grade('firstdate',xs=>xs.map(run))).every(c=>c.passed));
  assert.ok((await grade('firstdate',xs=>xs.map(()=>0))).every(c=>!c.passed));
});
test('each candidate gets both tool menus on exactly the supported contracts',()=>{
  const jobs=plan();
  assert.equal(jobs.length,440);
  assert.ok(catalog.some(a=>a.id==='firstdate-web'));
  assert.equal(new Set(jobs.map(j=>[j.id,j.task,j.target,j.shell].join('/'))).size,jobs.length);
  for(const id of models){
    const own=jobs.filter(j=>j.id===id);
    assert.equal(own.filter(j=>j.shell==='bash').length,11);
    assert.equal(own.filter(j=>j.shell==='tools').length,11);
  }
  for(const id of controls)assert.throws(()=>plan([id]),/non-control/);
  assert.throws(()=>create('reader','wasm'));
  assert.throws(()=>create('missing','web'));
});

test('function guidance and read-only investigation expose the same examples without editing files',async()=>{
  const {Session}=require('../src/spud/session');
  for(const target of ['web','python','wasm','docker']){
    const spec={prompt:'Compute a sum',examples:[[[1,2,3],6],[[2,3,4],9]]};
    const app=create('custom',target,undefined,spec);
    const tools=toolbox(app,async job=>job.inputs.map(row=>row.reduce((a,b)=>a+b)));
    const before=app.project.snapshot();
    const seen=[];
    const model={id:'practice',connect:async()=>'practice',chat:async(messages,schemas)=>{
      seen.push(structuredClone(messages));
      const names=schemas.map(s=>s.function.name);
      assert.ok(names.includes('read_project_spec'));
      assert.ok(!names.includes('write_file'));
      return {message:seen.length===1?{role:'assistant',tool_calls:[{id:'examples',type:'function',
        function:{name:'read_project_spec',arguments:'{}'}}]}:{role:'assistant',content:'There are two examples.'}};
    }};
    const session=new Session({tools,model,strategy:'investigate'});
    await session.run('Do you see the examples?');
    assert.equal(seen.length,2);
    assert.match(seen[0][0].content,/Compute a sum/);
    assert.match(seen[1].at(-1).content,/Input: \[2,3,4\] → Expected output: 9/);
    session.setStrategy('guided');
    assert.match(session.systemPrompt(),/Expected output: 9/);
    assert.deepEqual(app.project.snapshot(),before);
  }
});
test('nine independent checks per applet and a working calculator reference',async()=>{
  for(const task of Object.keys(tasks)){
    const rows=await grade(task,async inputs=>inputs.map(()=>null));
    assert.equal(rows.length,9);
    assert.ok(rows.some(c=>!c.passed));
  }
  assert.ok((await grade('meeting',async inputs=>inputs.map(meeting))).every(c=>c.passed));
  const wrong=await grade('meeting',async inputs=>inputs.map(([p,m,r])=>Math.floor(p*m*r/60)));
  assert.ok(wrong.find(c=>c.name==='half up'&&!c.passed));
});
test('custom example contracts remain separate from the benchmark catalog',()=>{
  const spec={prompt:'Add three integers',examples:[[[1,2,3],6]]};
  for(const target of ['web','wasm','python']){
    const app=create('custom',target,undefined,spec);
    assert.equal(app.prompt,spec.prompt);
    assert.deepEqual(create('custom',target,app.project.snapshot(),spec).examples,spec.examples);
  }
  assert.throws(()=>create('custom','web',undefined,{...spec,examples:[]}));
  assert.throws(()=>create('custom','wasm',undefined,{...spec,examples:[['abc',3]]}));
  assert.throws(()=>create('custom','page',undefined,spec));
  assert.ok(!catalog.some(c=>c.task==='custom'));
});
test('paired reporting compares matching models within each task and counts actual Bash use',()=>{
  const {paired,summarize}=require('../bench/applet-report');
  const row={model:'a',app:'meeting-web',shell:'tools',score:7,trace:[],events:[]};
  const result=paired([summarize(row),summarize({...row,shell:'bash',score:9,events:[{kind:'tool',name:'bash'}]}),
    summarize({...row,app:'reader-web'}),summarize({...row,shell:'bash',model:'b'}),
    summarize({...row,model:'b',providerError:true})]);
  assert.deepEqual(result,{n:1,wins:1,losses:0,ties:0,tools:7,bash:9,used:1});
});
test('browser launches reject installed project options before provisioning',()=>{
  const {options}=require('../scripts/web.cjs');
  const args=['--mode','browser'];
  assert.equal(options(args).mode,'browser');
  assert.throws(()=>options([...args,'--include','x.py']));
  assert.throws(()=>options([...args,'--open','sample']));
  assert.throws(()=>options(args.slice(1)));
});
test('source changes are atomic and the shell cannot be dispatched when disabled',async()=>{
  const app=create('meeting','web');
  const before=app.project.snapshot();
  assert.throws(()=>app.project.replace({...before,'../x':'oops'}));
  assert.throws(()=>app.project.write('app.js','x'.repeat(65537)));
  assert.deepEqual(before,app.project.snapshot());
  let touched=false;
  const tools=toolbox(app,()=>{touched=true},false);
  await assert.rejects(tools.execute('bash',{command:'ls'}),/unavailable/);
  assert.equal(touched,false);
  await tools.execute('patch',{path:'app.js',old_str:'null',new_str:'1'});
  assert.match(app.project.read('app.js'),/return 1/);
});
test('the real Session sees public examples, then freezes files before independent grading',async()=>{
  const job=plan().find(j=>j.target==='python'&&j.shell==='tools'),requests=[];
  const client={id:job.id,connect:async()=>job.id,chat:async(messages,tools)=>{
    assert.ok(!JSON.stringify(messages).includes('4321'));
    assert.ok(!tools.some(t=>t.function.name==='bash'));
    const i=requests.push(1);
    return {message:i<3?{role:'assistant',tool_calls:[{id:'c'+i,type:'function',function:i===1?
      {name:'write_file',arguments:JSON.stringify({path:'app.py',content:'fixture'})}:{name:'run_tests',arguments:'{}'}}]}:{role:'assistant',content:'done'}};
  }};
  const observed=[];
  const result=await run(job,client,async({source,inputs})=>{
    assert.equal(source,'fixture');observed.push(inputs.length);return inputs.map(meeting);
  });
  assert.deepEqual(observed,[2,9]);
  assert.equal(result.score,9);
  assert.equal(result.stopReason,'answered');
  assert.equal(result.events.filter(e=>e.kind==='tool').length,2);
});
test('the published trial matrix has one sanitized result per planned job',()=>{
  const rows=require('../bench/results/applet-trials.json');
  const {paired,report}=require('../bench/applet-report');
  const fields=new Set('model app shell score prior stop failedToExecute unavailable calls bash missing missingInterpreter elapsedMs usd requests priced runtimeMs assetBytes'.split(' '));
  assert.ok(rows.every(r=>Object.keys(r).every(k=>fields.has(k))));
  assert.deepEqual(rows.filter(r=>!['meeting-docker','meeting-wasm'].includes(r.app)).map(r=>[r.model,r.app,r.shell].join('/')).sort(),
    plan().map(j=>[j.id,j.task+'-'+j.target,j.shell].join('/')).sort());
  assert.equal(paired(rows).n,260);
  assert.equal(report(rows),require('node:fs').readFileSync(path.resolve(__dirname,'../bench/results/applet-trials.md'),'utf8').replaceAll('\r\n','\n'));
});
test('browser interpreter probes are a separate option from the original Bash trials',async()=>{
  for(const shell of ['bash','probes']){
    let turn=0;
    const client={id:'fixture',connect:async()=>'fixture',chat:async()=>({message:turn++?{role:'assistant',content:'Done'}:
      {role:'assistant',tool_calls:[{id:'shell',type:'function',function:{name:'bash',arguments:'{"command":"pwd"}'}}]}})};
    const seen=[];
    const result=await run({id:client.id,task:'meeting',target:'web',shell},client,async job=>{
      if(!job.command)return job.inputs.map(meeting);
      seen.push(job.snippets);
      return {exit:0,text:'/tmp/project'};
    });
    assert.deepEqual(seen,[shell==='probes'?true:undefined]);
    assert.equal(result.shell,shell);
  }
});
test('installed benchmarks validate applet selections and retain their own run history',async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'spud-applet-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const b=new Benchmarks(dir,async(model,sink,app,options)=>({model:model.id,app,score:9,mode:options.mode,events:[]}));
  const start=changes=>b.start('http://127.0.0.1:18800/v1',{model:'local',app:'meeting-web',mode:'applet',seconds:150,shell:'tools',...changes});
  for(const changes of [{mode:'guided'},{seconds:151},{shell:'all'},{app:'reader-wasm'}])assert.throws(()=>start(changes));
  assert.throws(()=>start({app:'meeting-docker',shell:'probes'}));
  const {id}=start({shell:'probes'});
  await b.done;
  assert.equal(b.read(id).app,'meeting-web');
  assert.equal(b.read(id).shell,'probes');
  assert.equal(b.list()[0].score,9);
});
test('OpenRouter browser projects allow model discovery without a default or paid calls',async t=>{
  const {Router}=require('../src/spud/router');
  const {browserRouter}=require('../src/spud/applet-web');
  let calls=0;
  const model=browserRouter(new Router({key:'dummy'},async url=>{
    calls++;
    assert.ok(url.endsWith('/models'));
    return Response.json({data:[{id:'fixture',supported_parameters:['tools']}]});
  }));
  const app=await studio({model});
  t.after(()=>app.close());
  const {post}=await require('./helpers/spud-web-client')(app.url);
  assert.deepEqual(await (await post('models')).json(),{ids:['fixture']});
  assert.equal((await post('chat',{provider:'openrouter',id:'',messages:[],tools:[]})).status,400);
  assert.equal(calls,1);
});
test('the browser broker offers inference only to an authenticated tab',async t=>{
  const app=await studio({model:{id:'fake',models:async()=>['fake'],chat:async()=>({message:{content:'ok'}})}});
  t.after(()=>app.close());
  const {origin,post}=await require('./helpers/spud-web-client')(app.url);
  const info=await (await post('info')).json();
  assert.notEqual(info.frame,origin);
  assert.equal((await post('chat',{provider:'local',id:'fake',messages:[],tools:[]})).status,200);
  assert.equal((await post('chat',{provider:'openrouter',id:'fake',messages:[],tools:[]})).status,400);
  for(const route of ['run','read','export','projects','start-bench','background'])assert.equal((await post(route)).status,404);
  assert.equal((await fetch(info.frame+'/api')).status,404);
  assert.equal((await fetch(info.frame+'/worker.js',{method:'POST'})).status,403);
  assert.match((await fetch(info.frame+'/worker.js')).headers.get('content-security-policy'),/connect-src 'self'/);
});
