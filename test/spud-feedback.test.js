'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Feedback,comparison,evidence}=require('../src/spud/feedback');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const {redact}=require('../scripts/public-traces.cjs');
const replay=require('../ui/replay');

test('offline setup guidance only names the configured stack',()=>{
  const {redirect}=require('../src/spud/shells');
  const {error}=redirect('bash','cd /tmp/project && npm init -y && npm install node:test','javascript');
  assert.match(error,/run_tests.*node:test/);
  assert.doesNotMatch(error,/python|pytest/i);
});

test('public sample streak follows output across commands, isolates fixtures and resets after success',()=>{
  const f=new Feedback();
  let i=0;
  function check(actual,id='sample',stdin='',ok=false){
    return f.observe('bash',{command:String(++i)},{ok,exit:0,text:'result',sample:comparison(id,'ab',actual),
      execution:evidence({stdout:actual},stdin)}, {},15);
  }
  assert.match(check(''),/stdin is empty/);
  assert.match(check(''),/twice/);
  assert.match(check(''),/Three/);
  assert.equal(check(''),'');
  assert.equal(check('x','other'),'');
  assert.equal(check('y','other'),'');
  assert.equal(check('ab','sample','',true),'');
  assert.match(check('a'),/passed previously/);
  assert.equal(check('b'),'');
  check('a');
  assert.match(check('b'),/alternate/);
  assert.equal(check('','new',null),'');
  assert.equal(check('','silent','',true),'');
});
test('unrelated reads preserve a diagnostic until the next saved edit',()=>{
  const f=new Feedback(),tools={schemas:[],project:{names:['a.py']}};
  const fail={ok:false,text:'a.py failed',exit:1};
  f.observe('run_tests',{},fail,tools,10);
  f.observe('read_file',{path:'a.py'},{ok:true},tools,9);
  assert.match(f.observe('run',{},{...fail,issue:'absent'},tools,8),/Earlier unresolved/);
  f.observe('write_file',{path:'a.py'},{changed:true},tools,7);
  assert.equal(f.observe('run',{},fail,tools,6),'');
});
const call=(name,args)=>({tool_calls:[{id:'a',function:{name,arguments:JSON.stringify(args)}}]});
async function fixture(messages,hints=true){
  const events=[],requests=[];
  const tools=await toolbox({mode:'workspace'});
  tools.project.write('app.py','pass');
  tools.worker={execute:async()=>{}};
  const contract={required:['app.py'],check:async files=>({ok:files['app.py']==='done',gate:'scaffold',text:'check'})};
  const model={connect:async()=>'test',chat:async history=>{
    requests.push(structuredClone(history));
    return {message:messages.shift()||{content:'done'}};
  }};
  const session=new Session({model,tools,contract,tuning:{hints,repair:true},sink:e=>events.push(e)});
  const result=await session.run('Save app.py');
  return {events,requests,result,tools};
}
test('a repeated argument error gets a shape before the stall guard, then a corrected write executes once',async()=>{
  const write=content=>call('write_file',{path:'app.py',content});
  const {events,result,tools}=await fixture([call('read_file',{path:'app.py'}),write(),call('list_files',{}),write(),write('done')]);
  assert.equal(result.reason,'answered');
  assert.equal(tools.project.read('app.py'),'done');
  const rejected=events.filter(e=>e.kind==='tool'&&e.issue==='arguments');
  assert.match(rejected[0].text,/already exists/);
  assert.match(rejected[1].text,/"content":"<content>".*patch/);
  assert.equal(events.filter(e=>e.kind==='tool'&&e.changed).length,1);
  assert.equal(events.filter(e=>e.kind==='turn_summary'&&e.rejected&&e.dispatched===0).length,2);
});
test('text imitating a tool receives bounded help and never runs automatically',async()=>{
  const fake={content:'Here is my plan\n~~~python\n["list_files"]\n~~~'.replaceAll('~',String.fromCharCode(96))};
  const {requests,events,result}=await fixture([{content:'first'},fake,fake]);
  assert.equal(result.reason,'failed_check');
  assert.equal(requests.length,3);
  assert.equal(requests[1].at(-2).content,'first');
  assert.match(requests[2].at(-1).content,/Invoke list_files/);
  assert.equal(result.calls,0);
  const safe=redact(events);
  assert.ok(!JSON.stringify(safe).includes('Here is my plan'));
  assert.equal(safe.filter(e=>e.kind==='turn_summary'&&e.mentioned==='list_files').length,2);
  const disabled=await fixture([fake,fake],false);
  assert.equal(disabled.requests.length,2);
  assert.ok(!disabled.events.some(e=>e.kind==='recommendation'));
});
test('unsent textual patches get one correction even after successful tools',async()=>{
  const fake={content:'[patch(path="app.py", old_str="pass", new_str="done")]'};
  const {requests,tools,result}=await fixture([call('read_file',{path:'app.py'}),fake,fake]);
  assert.equal(requests.length,3);
  assert.match(requests[2].at(-1).content,/Invoke patch/);
  assert.equal(result.calls,1);
  assert.equal(tools.project.read('app.py'),'pass');
});
test('shell syntax errors take precedence over empty stdin guesses',()=>{
  const hint=new Feedback().observe('bash',{}, {ok:false,exit:0,stderrCause:'awk: syntax error',text:'error',
    execution:{stdoutBytes:0,stdinBytes:0,stderrBytes:17},sample:{id:'sample',expectedLines:2}}, {},10);
  assert.match(hint,/awk: syntax error/);
  assert.doesNotMatch(hint,/stdin is empty/);
});
test('public turn evidence is allowlisted and attached to the usage row',()=>{
  const safe=redact([{kind:'usage',at:0,turn:1},{kind:'turn_summary',at:1,turn:1,native:0,extracted:0,
    dispatched:0,rejected:0,edits:0,mentioned:'secret',gate:'secret',validation:'secret',text:'secret',passed:false}]);
  assert.ok(!JSON.stringify(safe).includes('secret'));
  const rows=replay.analyse(safe)[0].rows;
  assert.equal(rows.length,1);
  assert.equal(rows[0].summary.dispatched,0);
});

const fence=body=>'```tool_code\n'+body+'\n```';
test('required deliverables accept complete fenced batches and reject definitions and mixed batches',async()=>{
  const {projectCalls}=require('../src/spud/arguments');
  const {extractFromMessage}=require('../src/tools/tool_call_extractor');
  const {schemas}=await toolbox({mode:'workspace'});
  const write={function:'write_file',path:'a.py',content:'hello'};
  const json=items=>fence(JSON.stringify(items)).replace('tool_code','json');
  for(const tag of ['python','json','']){
    const content=json([write]).replace('json',tag);
    assert.equal(projectCalls(content,schemas),undefined);
    assert.equal(projectCalls(content,schemas,{expected:true})[0].function.name,'write_file');
  }
  for(const content of [json(schemas),json([write,{name:'list_files',arguments:{}}]),
    'Example '+json([write]),json([write]).replace('"hello"','"hi","content":"hello"')]){
    assert.equal(projectCalls(content,schemas,{expected:true}),undefined);
    assert.equal(extractFromMessage({content},schemas).patched,false);
  }
});
test('shell recovery reads one literal command only for the assigned benchmark',()=>{
  const {projectCalls}=require('../src/spud/arguments');
  const schemas=['submit','bash','python'].map(name=>require('../src/spud/tools').schema(name,'',['command']));
  const read=(body,opts={expected:true,engine:'bash'})=>projectCalls(fence(body),schemas,opts);
  const valid="[submit(command='awk \\'{print \"\\n\"}\\' ledger.tsv')]";
  assert.equal(JSON.parse(read(valid)[0].function.arguments).command,"awk '{print \"\\n\"}' ledger.tsv");
  assert.equal(read(valid,{expected:true}),undefined);
  assert.equal(read(valid,{engine:'bash'}),undefined);
  assert.equal(read('[bash(command="pwd")]')[0].function.name,'bash');
  for(const body of ['[python(command="pwd")]','[submit(command=run())]','[submit(command="a"+"b")]',
    '[submit(command="")]','[submit(command="a"),submit(command="b")]',valid+' Finished.'])
    assert.equal(read(body),undefined);
});
test('tool_code recovery requires a standalone complete batch and offered schemas',async()=>{
  const {projectCalls}=require('../src/spud/arguments');
  const {schemas}=await toolbox({mode:'workspace'});
  const one='{"function":"write_file","path":"app.py","content":"a,}"}';
  const good=fence('['+one+']');
  assert.equal(JSON.parse(projectCalls(good,schemas)[0].function.arguments).content,'a,}');
  assert.equal(projectCalls(good,[]),undefined);
  for(const invalid of ['Example '+good,good+' trailing',good.replace('tool_code','python'),
    good.replace('a,}', 'a,}","content":"other'),fence('["list_files"]'),
    fence('['+one+',{"function":"unknown"}]'),fence('[{"function":"write_file","path":"a.py"}]'),
    fence('[{"function":"write_file","parameters":{"path":"a.py","content":false}}]')]){
    assert.equal(projectCalls(invalid,schemas),undefined);
  }
});
test('a complete starter replacement checks after all writes, including a final unchanged file',async()=>{
  const tools=await toolbox({mode:'workspace'});
  tools.worker={execute:async()=>{}};
  const required=['app.py','main.py','test.py'];
  for(const file of required)tools.project.write(file,'old');
  const checks=[],events=[];
  const contract={required,check:async files=>{
    checks.push(files);
    return {ok:files['main.py']==='new',gate:'tests',text:'check'};
  }};
  const content=fence(JSON.stringify(required.map(path=>({function:'write_file',path,content:path==='test.py'?'old':'new'}))));
  let i=0;
  const model={connect:async()=>'test',chat:async()=>({message:{content:i++?'done':content}})};
  const session=new Session({model,tools,contract,sink:e=>events.push(e)});
  assert.equal((await session.run('Implement')).reason,'answered');
  assert.ok(checks.length&&checks.every(files=>files['main.py']==='new'&&files['app.py']==='new'));
  assert.equal(events.filter(e=>e.kind==='skipped').length,0);
  const summary=events.find(e=>e.kind==='turn_summary');
  assert.deepEqual([summary.native,summary.extracted,summary.dispatched,summary.edits],[0,3,3,2]);
});
test('immediate duplicate invalid writes get specific help from the interception guard',async()=>{
  const bad=call('write_file',{path:'app.py'});
  const {requests}=await fixture([bad,bad,call('write_file',{path:'app.py',content:'done'})]);
  assert.match(requests[2].at(-1).content,/"content":"<content>"/);
});
