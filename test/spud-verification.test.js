'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {evaluate,validate,Assertions}=require('../src/spud/expectations');
const {prepare}=require('../src/spud/arguments');
const {schema,toolbox}=require('../src/spud/tools');
const {Session}=require('../src/spud/session');
const {stability}=require('../src/spud/stability');
const {difference}=require('../src/managed/feedback');
const {redact}=require('../scripts/public-traces.cjs');
const replay=require('../ui/replay');
const {report}=require('../src/spud/tool-metrics');
const {Feedback}=require('../src/spud/feedback');

test('exit and stdout predicates use original bytes and line boundaries',()=>{
  const run=(expect,stdout,status=0,extra={})=>evaluate(expect,{status,stdout,...extra}).state;
  assert.equal(run({exit:'nonzero',stdout:{empty:true}},'',2),'passed');
  assert.equal(run({exit:'nonzero',stdout:{empty:true}},'sF\n'),'failed');
  assert.equal(run({stdout:{empty:true}},'\n'),'failed');
  assert.equal(run({stdout:{lines:3}},'a\r\n\nb'),'passed');
  assert.equal(run({stdout:{lines:0}},''),'passed');
  assert.equal(run({stdout:{equals:'a\n'}},'a'),'failed');
  assert.equal(run({stdout:{contains:'[.*]'}},'hi[.*]'),'passed');
  assert.equal(run({stdout:{contains:'x'}},'x',0,{truncated:true}),'inconclusive');
  assert.equal(run({exit:1,stdout:{contains:'x'}},'x',0,{truncated:true}),'failed');
  for(const extra of [{signal:'SIGKILL'},{error:'ENOENT'},{error:'ETIMEDOUT'}])
    assert.equal(run({exit:'nonzero'},'',1,extra),'inconclusive');
  assert.equal(run({exit:'nonzero'},'',127),'inconclusive');
});
test('nested validation rejects duplicates, bad types and ambiguous rules',()=>{
  const fn=schema('bash','',['command','expect?']).function;
  const parse=s=>prepare(s,fn,{},true);
  assert.throws(()=>parse('{"command":"x","expect":{"exit":0,"exit":1}}'));
  assert.throws(()=>parse('{"command":"x","expect":{"stdout":{"lines":1,"li\\u006ees":2}}}'));
  for(const expect of [{},{exit:-1},{exit:'0'},{extra:2},{stdout:{lines:0,empty:true}},
    {stdout:{empty:1}},{stdout:{equals:'é'.repeat(257)}},{stdout:{contains:''}}])
    assert.throws(()=>parse({command:'x',expect}));
  assert.deepEqual(parse('{"cmd":"x","expect":{"stdout":{"equals":"a,}"}}}').args.expect.stdout,{equals:'a,}'});
  assert.throws(()=>validate('argv',['\0']));
  assert.throws(()=>validate('fixtures',{'app.py':'x'}));
});
test('relaxing a predicate does not clear a failure on the current revision',()=>{
  const a=new Assertions();
  const probe=(expect,ok)=>a.observe('bash',{command:'x',expect},{ok,assertion:{state:ok?'passed':'failed'}});
  probe({exit:0,stdout:{empty:true}},false);
  probe({exit:0},true);
  assert.equal(a.report().unresolved,1);
  probe({stdout:{empty:true},exit:0},true);
  assert.equal(a.report().unresolved,0);
  probe({exit:2},false);
  a.observe('patch',{}, {changed:true});
  assert.equal(a.report().stale,1);
});
test('small comparison preserves whitespace and repeated lines within both caps',()=>{
  const s='0.693\n1.099\n1.386\nBEST 1.386',t='BEST 1.386\nBEST 1.386';
  assert.equal(difference(s,t).diff,undefined);
  assert.equal(difference(s,t,true).diff,'-0.693\n-1.099\n-1.386\n BEST 1.386\n+BEST 1.386');
  assert.equal(difference(' a\n\nb',' a\nb',true).diff,'  a\n-\n b');
  for(const text of ['\0','x\n'.repeat(13),'é'.repeat(257)])assert.equal(difference(text,'x',true).diff,undefined);
});
test('fresh stability probes distinguish timing noise, changed failed tests and worker errors',async()=>{
  let i=0;
  const stable=await stability(async()=>({ok:true,text:'1 passed in '+(++i)+'s'}),3);
  let speed=0;
  const ruby=await stability(async()=>({ok:true,transcript:'31.'+(++speed)+' runs/s.\n1 runs, 1 assertions, 0 failures'}),3);
  assert.equal(ruby.ok,true);
  assert.equal(i,3);
  assert.equal(stable.ok,true);
  const variable=await stability(async()=>({ok:false,text:'FAILED suite::t'+(++i)+' - details'}),3);
  assert.equal(variable.stability.state,'inconsistent');
  assert.match(variable.text,/suite::t4/);
  const error=await stability(async()=>({unavailable:true,ok:false}),3);
  assert.equal(error.stability.state,'inconclusive');
  assert.equal(error.stability.samples.length,1);
  await assert.rejects(stability(()=>{},3,AbortSignal.abort()));
});
const call=(name,args)=>({function:{name,arguments:JSON.stringify(args)}});
const reply=calls=>({tool_calls:calls.map((c,i)=>({...c,id:String(i)}))});
async function simulate(first,options={},configure=()=>{}){
  const tools=await toolbox({mode:'workspace'}),events=[],requests=[];
  configure(tools);
  const model={connect:async()=>'test',chat:async ms=>{
    requests.push(structuredClone(ms));
    return {message:requests.length===1?reply(first):{content:'Done'}};
  }};
  const result=await new Session({model,tools,inspect:true,sink:e=>events.push(e),...options}).run('Task');
  return {result,requests,tools,events};
}
test('investigation reuses equivalent reads and caps distinct probes while answering every ID',async()=>{
  const calls=[call('read_file',{path:'./a.py'}),call('read_file',{raw:false,path:'a.py'}),
    call('search',{query:'x'}),call('search',{context:1,query:'x'}),call('search',{context:0,query:'x'})];
  const {requests,events}=await simulate(calls,{strategy:'investigate',readLimit:2},t=>t.project.write('a.py','x'));
  assert.deepEqual(requests[1].filter(m=>m.role==='tool').map(m=>m.tool_call_id),['0','1','2','3','4']);
  const s=events.find(e=>e.kind==='turn_summary');
  assert.deepEqual([s.requested,s.distinct,s.dispatched,s.reused,s.skipped],[5,3,2,2,1]);
  assert.equal(report({events}).activity.reused,2);
  assert.match(replay.report({events}),/2 reused/);
  const safe=redact(events);
  assert.equal(safe.find(e=>e.kind==='turn_summary').distinct,3);
});
test('project edits invalidate cached reads and the full starter batch uses normalized paths',async()=>{
  const write=(path,content)=>call('write_file',{path,content}),read=call('read_file',{path:'main.py'});
  const contract={required:['main.py','app.py','main.py'],check:async f=>({ok:f['app.py']==='new',gate:'tests',text:'checked'})};
  const {events}=await simulate([write('./main.py','A'),write('./app.py','new'),read,write('main.py','B'),read],{contract},
    t=>{t.worker={execute:async()=>{}};t.project.write('app.py','old')});
  assert.equal(events.find(e=>e.kind==='check').ok,true);
  assert.deepEqual(events.filter(e=>e.kind==='tool'&&e.name==='read_file').map(e=>e.text),['1: A','1: B']);
});
test('inspection before a complete starter batch does not check a partially saved project',async()=>{
  const seen=[],contract={required:['main.py','app.py'],check:async files=>{
    seen.push(files);return {ok:files['app.py']==='updated',gate:'tests',text:'checked'};
  }};
  const {events}=await simulate([call('list_files',{}),call('read_file',{path:'/tmp/project/app.py'}),
    call('write_file',{path:'/tmp/project/main.py',content:'main'}),call('write_file',{path:'app.py',content:'updated'})],
    {contract},t=>{t.worker={execute:async()=>{}};t.project.write('app.py','starter')});
  assert.equal(seen[0]['app.py'],'updated');
  assert.ok(!events.some(e=>e.kind==='skipped'));
  const fn=schema('read_file','',['path']).function;
  for(const path of ['/main.py','/tmp/project2/app.py','/tmp/project/../app.py'])
    assert.throws(()=>require('../src/spud/project').filename(prepare({path},fn,{}).args.path));
  assert.equal(prepare({path:'/tmp/project/main.py'},fn,{},false).args.path,'/tmp/project/main.py');
});
test('step validation checks nested rules and rejects overrides and unbounded sequences',()=>{
  validate('steps',[{}, {argv:['a b'],stdin:'text',expect:{stdout:{empty:true}}}]);
  for(const bad of [[],Array(6).fill({}),[{path:'a.py'}],[{argv:[1]}],[{stdin:false}],[{expect:{exit:-1}}]])
    assert.throws(()=>validate('steps',bad));
});
test('gate validation points multi-gate requests to a single valid call',()=>{
  const fn=schema('run_gate','',['gate','repeat?']).function;
  fn.parameters.properties.gate.enum=['syntax','stability'];
  assert.throws(()=>prepare({gate:'layout,syntax,stability',repeat:3},fn,{}),/one gate per call.*"gate":"stability"/);
});
test('a failed expectation survives passing public checks and triggers one bounded reminder',async()=>{
  const contract={required:['a.py'],check:async()=>({ok:true,gate:'tests',text:'pass'})};
  const {events,requests}=await simulate([call('bash',{command:'secret',expect:{stdout:{equals:'secret'}}})],{contract},t=>{
    t.worker={execute:async()=>{}};
    t.project.write('a.py','pass');
    t.schemas.push(schema('bash','',['command','expect?']));
    t.execute=async(_,a)=>({ok:false,text:'mismatch',assertion:evaluate(a.expect,{status:0,stdout:''})});
  });
  assert.equal(requests.length,3);
  assert.match(requests[2].at(-1).content,/unresolved manual/);
  assert.equal(events.at(-1).assertions.unresolved,1);
  assert.equal(replay.analyse(events)[0].bad,true);
  assert.doesNotMatch(JSON.stringify(redact(events)),/secret/);
});
test('replay keeps independent failures across test edits until a fresh example passes',()=>{
  const events=[{kind:'check',independent:true,ok:false,at:0},
    {kind:'change',keepsExamples:true,at:1},{kind:'check',ok:true,at:2}];
  assert.deepEqual(replay.analyse(events)[0].failures,[events[0]]);
  events.push({kind:'tool',name:'run_gate',gate:'examples',ok:true,at:3});
  assert.deepEqual(replay.analyse(events)[0].failures,[]);
});
test('permission advice names the selected runtime and retained cause excludes coaching',()=>{
  const f=new Feedback(),tools={worker:{},stack:'python',project:{names:[]}};
  f.observe('run_tests',{}, {ok:false,text:'x'.repeat(500),diagnostic:'AssertionError: broken'},tools,10);
  const hint=f.observe('bash',{command:'./main.py'},{ok:false,exit:126,text:'Permission denied',execution:{}},tools,9);
  assert.match(hint,/python3/);
  assert.match(hint,/AssertionError: broken/);
});
