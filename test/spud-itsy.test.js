'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {mismatch,promiseOnly,Patterns}=require('../src/spud/repair-hints');
const Applets=require('../ui/applets');
const {practice,sites,select}=require('../bench/office/web/itsy');
const action=(name,args)=>({tool_calls:[{id:'one',type:'function',function:{name,arguments:JSON.stringify(args)}}]});
const say=content=>({content});
const file=code=>say('app.js\n```js\n'+code+'\n```');
async function run(assistance,replies,whole=false,task='Fix the app'){
  const app=Applets.create('website','site'),events=[],inputs=[];
  app.project.write('app.js','const total = 42;');
  const model={id:'fixture',connect:async()=>'fixture',chat:async messages=>{
    inputs.push(structuredClone(messages));
    return {message:replies.shift(),finish:'stop'};
  }};
  const tools=Applets.toolbox(app,async job=>({ok:job.files['app.js']==='fixed()',text:'Check failed'}),false);
  const s=new Session({model,tools,assistance,maxTurns:replies.length,inspect:true,sink:e=>events.push(e)});
  if(whole)s.options={editingMode:'whole-files'};
  const result=await s.run(task);
  assert.notEqual(result.reason,'error');
  return {events,inputs,result,app};
}
test('explain a rejected patch, preserve the saved revision and tool ID, then accept only the exact retry',async()=>{
  const patch=old_str=>action('patch',{path:'app.js',old_str,new_str:'const total = 3;'});
  for(const level of [0,1]){
    const {events,inputs,app}=await run(level,[patch('const total = 5;'),patch('const total = 42;'),say('done')]);
    assert.equal(inputs[1].at(-1).tool_call_id,'one');
    assert.equal(inputs[1].at(-1).content.includes('column 15'),!!level);
    assert.equal(events.filter(e=>e.kind==='change').length,1);
    assert.equal(app.project.read('app.js'),'const total = 3;');
  }
});
test('bounded literal mismatch evidence handles ambiguous, private, CRLF and Unicode text',()=>{
  assert.match(mismatch('aaaa','aaa','a'),/Multiple/);
  assert.match(mismatch('function foo() {\r\n  return 1','function foo() {\n return 2','a'),/line 1, column 17/);
  assert.match(mismatch('😀 original value','😀 original stuff','a'),/column 12/);
  const prefix='x '.repeat(96);
  const hint=mismatch(prefix+'a',prefix+'b','a',{start:{},end:{},raw:{}});
  assert.match(hint,/column 193/);assert.match(hint,/"raw":true/);assert.ok(hint.length<420);
  assert.doesNotMatch(mismatch('const token = "private"','const token = "other"','a'),/private|other/);
  assert.match(mismatch('return cost + 1\nreturn cost + 2','return cost + 3','a'),/Possible matches/);
  assert.match(mismatch('a','totally unrelated','a'),/No reliable/);
});
test('redirect an unfinished edit once without penalizing explanations or extending turn limits',async()=>{
  const promise=say("I'll fix the app now.");
  const baseline=await run(1,[promise,promise]);
  assert.equal(baseline.inputs.length,1);
  const r=await run(2,[promise,promise,say('done')]);
  assert.equal(r.inputs.length,2);
  assert.match(r.inputs[1].at(-1).content,/No change/);
  assert.equal((await run(2,[promise])).inputs.length,1);
  for(const text of ['It already works.',"I'll update it, but I need permission.","I'll fix it?",'I fixed it.'])
    assert.equal(promiseOnly('Fix it',text),false);
  assert.equal(promiseOnly('Explain how to fix it',promise.content),false);
});
test('failed whole-file delivery gets targeted guidance and original checks still gate success',async()=>{
  const broken=say('app.js\n```js\nfixed()');
  const r=await run(1,[broken,file('fixed()')],true);
  assert.match(r.inputs[1].at(-1).content,/still open/);
  assert.equal(r.result.reason,'verified');
  assert.equal(r.events.filter(e=>e.kind==='change').length,1);
  const loop=await run(3,[file('a()'),file('b()'),file('a()'),file('fixed()')],true);
  assert.match(loop.inputs[3].at(-1).content,/exact version/);
  assert.equal(loop.result.reason,'verified');
});
test('same revision probe sequences trigger once and clear on change',()=>{
  const p=new Patterns(),read=k=>p.observe('read_file',k,{ok:true,text:k});
  read('a');read('b');read('a');assert.equal(p.cycle(),undefined);
  read('b');assert.match(p.cycle(),/identical results/);assert.equal(p.cycle(),undefined);
  read('a');read('b');p.observe('write_file',null,{changed:true});read('a');read('b');
  assert.equal(p.cycle(),undefined);
});
test('only shorten an unchanged numbered read while its complete source is still in the prompt',async()=>{
  const {toolbox}=require('../src/spud/tools');
  const read=action('read_file',{path:'app.py'}),list=action('list_files',{});
  for(const assistance of [0,3]){
    const tools=await toolbox({mode:'workspace'}),inputs=[],events=[];
    const source='a = 1\n'.repeat(90);
    tools.project.write('app.py',source);
    const replies=[read,list,read,list,say('done')];
    const model={connect:async()=>'test',chat:async m=>{
      inputs.push(structuredClone(m));
      return {message:replies.shift()};
    }};
    await new Session({tools,model,assistance,inspect:true,sink:e=>events.push(e)}).run('Update app.py');
    assert.equal(inputs[3].at(-1).content.startsWith('Unchanged'),!!assistance);
    assert.equal(inputs[4].at(-1).content.includes('identical results'),!!assistance);
    assert.ok(events.filter(e=>e.kind==='tool'&&e.name==='read_file').every(e=>e.text.includes('90: a = 1')));
    assert.equal(tools.project.read('app.py'),source);
  }
});
test('a missed patch clears read shortcuts and precise guidance uses the current schema',async()=>{
  const {toolbox}=require('../src/spud/tools');
  const tools=await toolbox({mode:'workspace'}),inputs=[];
  tools.project.write('app.py','total = 25\n'+'b = 1\n'.repeat(90));
  const read=action('read_file',{path:'app.py'});
  const replies=[read,action('patch',{path:'app.py',old_str:'total = 20',new_str:'total = 30'}),read,say('done')];
  const model={connect:async()=>'test',chat:async m=>{
    inputs.push(structuredClone(m));
    return {message:replies.shift()};
  }};
  await new Session({tools,model,assistance:3,maxTurns:4}).run('Update app.py');
  assert.match(inputs[2].at(-1).content,/"raw":true/);
  assert.match(inputs[3].at(-1).content,/1: total = 25/);
});
test('calibration excludes incomplete arms and never sees comparison tasks',()=>{
  assert.ok(!practice.some(t=>sites.includes(t)));
  const prior={editingMode:'whole-files'};
  const rows=practice.flatMap(app=>[{app,mode:'whole-files',score:7},{app,mode:'compact',score:9}]);
  assert.equal(select(rows.slice(0,-1),prior).mode,'whole-files');
  assert.equal(select(rows,prior).mode,'compact');
});
test('matched results count zero as a real grade and leave missing provider responses ungraded',()=>{
  const {paired}=require('../bench/office/web/itsy-results');
  const rows=Array.from('ABCD',round=>({round,model:'a',task:'b',score:round==='A'?null:9}));
  assert.equal(paired(rows).length,0);
  rows.push({...rows[0],score:0});
  assert.equal(paired(rows).length,1);
  assert.throws(()=>paired([...rows,rows[1]]),/Duplicate grade/);
});
test('disabling hints leaves promises and invalid formats alone',async()=>{
  const app=Applets.create('website','site'),events=[];
  const tools=Applets.toolbox(app,async()=>({ok:false,text:'failed'}),false);
  const model={id:'test',connect:async()=>'test',chat:async()=>({message:{content:"I'll fix the file now."}})};
  const s=new Session({model,tools,inspect:true,maxTurns:3,sink:e=>events.push(e)});
  s.tuning={...s.tuning,hints:false};
  await s.run('Fix app');
  assert.equal(events.filter(e=>e.kind==='response').length,1);
  s.options={editingMode:'whole-files'};
  await s.run('Fix app');
  assert.ok(!events.some(e=>e.assist));
});
