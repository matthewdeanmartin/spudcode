'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {toolbox,schema}=require('../src/spud/tools');
const {prepare}=require('../src/spud/arguments');
const {applyDiff}=require('../src/spud/edits');
const {Session}=require('../src/spud/session');
const {Workflow}=require('../src/spud/workflow');
const {settings,advice}=require('../src/spud/guidance');
const {Project}=require('../src/spud/project');
const fix=(name,raw,tools,loose=true)=>prepare(raw,tools.schemas.find(s=>s.function.name===name).function,tools,loose);
test('Bonsai Kiosk omitted patch path is recoverable only for one exact anchor',async()=>{
  const tools=await toolbox({mode:'workspace',template:'browser'});
  const args={old_str:"import { assert, expect } from 'node:test';",new_str:"import * as assert from 'node:test';"};
  tools.project.write('test/app.test.mjs',args.old_str+'\n');
  const good=fix('patch',args,tools);
  assert.equal(good.args.path,'test/app.test.mjs');
  assert.equal(good.args.new_str,args.new_str);
  assert.throws(()=>fix('patch',args,tools,false),/Missing string path/);
  tools.project.write('src/main.mjs',args.old_str);
  assert.throws(()=>fix('patch',args,tools),/Missing string path/);
  tools.project.write('src/main.mjs','');
  tools.project.write('test/app.test.mjs',args.old_str.repeat(2));
  assert.throws(()=>fix('patch',args,tools),/Missing string path/);
});
test('Bonsai reader supplied the test filename twice instead of the gate',()=>{
  const tools={schemas:[schema('run_gate','',['gate'])],contract:{test:'tests/test_cli.py'}};
  for(const gate of ['tests/test_cli.py','pytest','test',' Tests ']){
    assert.equal(fix('run_gate',{gate},tools).args.gate,'tests');
    assert.equal(fix('run_gate',{gate},tools,false).args.gate,gate);
  }
  assert.equal(fix('run_gate',{gate:'unrelated.py'},tools).args.gate,'unrelated.py');
});
test('recover envelopes, trailing commas, common key aliases and project separators',async()=>{
  const t=await toolbox({mode:'workspace',template:'python-cli'});
  const obj={filePath:'.\\tests\\test_cli.py',contents:'a,}\n'};
  for(const raw of [[obj],{parameters:obj},JSON.stringify(JSON.stringify(obj)),JSON.stringify(obj).slice(0,-1)+',}']){
    const fixed=fix('write_file',raw,t);
    assert.deepEqual(fixed.args,{path:'tests/test_cli.py',content:obj.contents});
    assert.ok(fixed.notes.length);
    assert.throws(()=>fix('write_file',raw,t,false));
  }
  t.project.write('main.py','a\r\nb\r\n');
  const p=fix('patch',{path:'main.py',oldString:'a\nb',newString:'c\nd'},t);
  assert.equal(p.args.new_str,'c\r\nd');
  assert.equal(p.args.old_str,'a\r\nb');
});
test('never invent contents, silently discard conflicts, expand a batch or bypass path checks',async()=>{
  const tools=await toolbox({mode:'workspace'});
  for(const raw of [{path:'x.py'}, {path:'x.py',content:'one',code:'two'}, {file:'x.py',text:1},
    [{path:'x.py',content:'x'},{path:'y.py',content:'y'}],'{invalid', '{"path":"x.py","path":"y.py","content":"z"}', {path:'x.py',content:'ok',extra:'ignored'}])
    assert.throws(()=>fix('write_file',raw,tools));
  const bad=fix('write_file',{filePath:'..\\bad.py',code:'bad'},tools);
  await assert.rejects(tools.execute('write_file',bad.args),/Rejected path/);
  assert.deepEqual(tools.project.names,[]);
});
test('a missing hunk header can be reconstructed without guessing line numbers',()=>{
  const t={schemas:[schema('apply_diff','',['path','diff'])],project:new Project()};
  for(const src of ['one\ntwo\n','two\ntwo\n','stale\n']){
    t.project.write('one.py',src);
    const {args}=fix('apply_diff',{path:'one.py',patch:'@@\n-two\n+three'},t);
    if(src.startsWith('one'))assert.equal(applyDiff(src,args.diff),'one\nthree\n');
    else assert.throws(()=>applyDiff(src,args.diff));
  }
});
test('session preserves original and effective calls and strict mode refuses aliases',async()=>{
  for(const repair of [true,false]){
    const tools=await toolbox({mode:'workspace'});
    const events=[],raw='{"file":"app.py","text":"here"}';
    const model={connect:async()=>'test',chat:async()=>({message:{tool_calls:[{id:'a',function:{name:'write_file',arguments:raw}}]}})};
    const s=new Session({model,tools,record:true,maxTurns:1,tuning:{repair},sink:e=>events.push(e)});
    await s.run('write');
    assert.equal(events.some(e=>e.kind==='repair'),repair);
    assert.equal(tools.project.names.length,repair?1:0);
    if(repair){
      const req=events.find(e=>e.kind==='request');
      assert.equal(req.original,raw);
      assert.equal(req.args.content,'here');
    }
  }
});
test('periodic checks coalesce batch edits and redirect repeated test churn to a separate probe',async()=>{
  const contract={required:['main.py'],test:'test.py',probe:async()=>({ok:false,text:'ImportError: missing symbol'})};
  const tools={contract,project:{snapshot:()=>({'main.py':'pass'})},worker:{}};
  const f=new Workflow({tools,tuning:{every:3},emit(){}},contract);
  const edit=(target,last=true)=>f.shouldCheck('write_file',{changed:true},target,last);
  assert.ok(edit('main.py'));f.edits=0;
  assert.equal(edit('test.py'),false);
  assert.equal(await f.probeTests(),undefined);
  assert.equal(edit('test.py'),false);
  assert.match(await f.probeTests(),/ImportError/);
  assert.equal(edit('main.py',false),false);
  assert.ok(edit('main.py'));
  assert.equal(await f.probeTests(),undefined);
  f.interval=0;
  assert.equal(edit('main.py'),false);
  assert.equal(f.shouldCheck('run_tests',{ok:false}),true);
});
test('compact environment advice and switches',()=>{
  assert.deepEqual(settings({SPUD_TOOL_MODE:'strict',SPUD_HINTS:'0',SPUD_CHECK_EVERY:'0'}),{repair:false,every:0,hints:false});
  assert.equal(settings({SPUD_CHECK_EVERY:'1'}).every,1);
  assert.match(advice('bash',{text:'python: command not found'},'python'),/sys.executable/);
  assert.match(advice('bash',{text:'No such file or directory'},'python'),/fresh copy/);
  assert.match(advice('bash',{text:'node:test does not provide expect'},'javascript'),/assert\/strict/);
  assert.equal(advice('bash',{ok:true,text:'FileNotFoundError'},'python'),'');
});

test('Bonsai patch containing only the new file gets a whole-file alternative without overwriting it',async()=>{
  const t=await toolbox({mode:'workspace',template:'python-cli'});
  const before=t.project.snapshot();
  assert.throws(()=>fix('patch',{new_str:'import sys\ndef run(): pass',path:'app.py'},t),/old_str.*write_file/);
  assert.deepEqual(t.project.snapshot(),before);
});
test('guide a bot that confuses tools, Node imports and shell commands',()=>{
  assert.match(advice('bash',{text:'bash: run_tests: command not found'},'javascript'),/tool with/);
  assert.match(advice('bash',{text:'bash: node:test: command not found'},'javascript'),/node --test/);
  assert.match(advice('bash',{ok:true,text:'No such file or directory\nexit: 2'},'python'),/project root/);
  assert.match(advice('run_tests',{text:"AttributeError: 'Namespace' object has no attribute 'classes'"},'python'),/parser/);
});
test('Bonsai study is a separate, comparable set with no private prompts, source or tool input',()=>{
  const runs=require('../ui/bonsai-runs.json');
  assert.equal(runs.length,8);
  assert.equal(new Set(runs.map(r=>r.id)).size,8);
  for(const r of runs){
    assert.equal(r.passed.filter(Boolean).length,r.score);
    assert.equal(r.checkNames.length,9);
    assert.equal(r.rubric,['password','reader'].includes(r.app)?'v2':'v1');
    assert.doesNotMatch(JSON.stringify(r),/"(args|files|prompt|initial|trace|content|command|messages|message|outputText|inputText|text|original|stdout|stderr|actual|expected)":/);
  }
  const data=require('../src/spud/metrics').published(runs).filter(r=>r.study);
  assert.equal(require('../ui/analytics').combinedRows(data).length,0);
  assert.equal(data.reduce((n,r)=>n+r.score,0),19);
});
