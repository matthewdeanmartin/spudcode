'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,grade,definitions}=require('../bench/hunt');
const {schedule}=require('../bench/router');
const {run}=require('../bench/spud');
function solution(qs){return qs.map((q,i)=>(i+1)+'. '+q.expected.join(' ')).join('\n')}
test('matched exploration rotated over six menus and two deterministic layouts',()=>{
  const queue=schedule('hunt',['a','b']).queue;
  assert.equal(queue.length,12);
  for(const id of ['a','b'])assert.deepEqual(new Set(queue.filter(q=>q.id===id).map(q=>q.app)),new Set(Object.keys(definitions)));
  for(const v of ['a','b']){
    const {files,questions}=fixture(v);
    const largest=Object.keys(files).sort((a,b)=>Buffer.byteLength(files[b])-Buffer.byteLength(files[a]))[0];
    assert.equal(questions[1].expected[0],largest+':'+files[largest].trim().split('\n').length);
    const answer=solution(questions);
    const score=s=>grade(questions,s).checks.filter(c=>c.passed).length;
    assert.equal(score(answer),9);
    assert.equal(score(solution(fixture(v==='a'?'b':'a').questions)),0);
    assert.equal(score(answer+'\n1. lib/old.py:4'),8);
    assert.equal(score('4. '+questions[3].expected[0]),0);
    assert.equal(score('4. '+Array(2).fill(questions[3].expected[0]).join(' ')),0);
    assert.equal(score('4. '+[...questions[3].expected].reverse().join(', ')),1);
    assert.equal(score('1. lib/old.py:4 '+questions[0].expected[0]),0);
    assert.equal(score(''),0);
  }
});
test('structured exploration has no command or edit access and records evidence',async()=>{
  let turn=0;
  const model={id:'mock',connect:async()=>'mock',chat:async(messages,schemas)=>{
    assert.deepEqual(schemas.map(s=>s.function.name),['list_files','read_file','search']);
    if(!turn++)return {message:{tool_calls:[{id:'1',type:'function',function:{name:'list_files',arguments:'{}'}}]}};
    assert.match(messages.at(-1).content,/src\/rates.py/);
    return {message:{content:solution(fixture().questions)}};
  }};
  const r=await run(model,undefined,'hunt-tools');
  assert.equal(r.score,9);
  assert.equal(r.toolCalls,1);
  assert.deepEqual(r.files,r.initial);
  assert.equal(r.events.filter(e=>e.kind==='answer').length,1);
});

test('exploration counters distinguish finding a file from citing the right line',()=>{
  const {evidence}=require('../src/spud/hunt-metrics');
  const {questions,files}=fixture();
  const details=grade(questions,solution(questions).replace('counter.py:12','counter.py:11'));
  const request={kind:'request',name:'read_file',args:{path:'src/rates.py'}};
  const e=evidence({mode:'hunt',initial:files,details,events:[
    {kind:'usage',at:20,input:123,output:32},request,
    {kind:'tool',at:120,ok:true,text:'hi',target:'src/rates.py'},request,
    {kind:'tool',at:121,ok:false,text:'bad'},{kind:'answer',text:'1. bin/counter.py:11'}]});
  const metrics=require('../src/spud/metrics');
  const row=metrics.summary({mode:'hunt',app:'hunt-tools',hunt:e,status:'finished',stopReason:'answered'});
  assert.equal(metrics.personal([row])[0].hunt.fileHits,9);
  assert.equal(metrics.personal([{...row,stopReason:'error'}]).length,0);
  assert.equal(e.fileHits,9);
  assert.equal(e.passed.filter(Boolean).length,8);
  assert.equal(e.firstPathMs,100);
  assert.equal(e.failed,1);
  assert.equal(e.repeats,1);
  assert.equal(e.readRepeats,1);
  assert.equal(e.outputBytes,5);
  assert.equal(e.outputTokens,32);
  assert.equal(e.inputTokens,123);
  assert.equal(e.answered,true);
});

test('offline hunt data includes numeric counters and controlled labels only',()=>{
  const rows=[...require('../bench/results/spud-s53-hunt.json'),...require('../bench/results/spud-s58-hunt.json')];
  const known=require('../bench/results/capability-v1.json').map(r=>r.model);
  assert.equal(new Set(rows.map(r=>r.model)).size,10);
  assert.equal(new Set(rows.map(r=>r.revision+r.rubric+r.model+r.app)).size,rows.length);
  for(const r of rows){
    assert.ok(known.includes(r.model)&&Object.hasOwn(definitions,r.app));
    assert.equal(r.score,r.hunt.passed.filter(Boolean).length);
    assert.ok(r.hunt.fileHits>=r.score&&r.hunt.fileHits<=9);
    assert.equal(r.hunt.passed.length,9);
    assert.equal(r.provider,'openrouter');
    assert.match(r.revision,/^[a-f0-9]{40}$/);
    assert.match(r.rubric,/^hunt-v1-[ab]$/);
    assert.deepEqual(Object.keys(r).sort(),['model','app','provider','revision','rubric','score','elapsedMs','toolCalls','stopReason','cost','hunt'].filter(k=>k!=='cost'||k in r).sort());
    const {passed,...numbers}=r.hunt;
    assert.ok(passed.every(v=>typeof v==='boolean'));
    assert.ok(Object.values(numbers).every(n=>n==null||Number.isFinite(n)||typeof n==='boolean'));
  }
});

test('repeated citations count once per answer and archived grades retain the recorded score',()=>{
  const {corrected}=require('../bench/hunt');
  const {questions}=fixture();
  const first=questions[0].expected[0];
  const text=solution(questions).replace(first,first+' ('+first.replace(':',':L')+')');
  const prior={mode:'hunt',rubric:'hunt-v1-a',score:8,events:[{kind:'answer',text}]};
  const fixed=corrected(prior);
  assert.equal(fixed.score,9);
  assert.equal(fixed.originalScore,8);
  assert.equal(corrected(fixed),fixed);
  assert.equal(prior.score,8);
  assert.equal(grade(questions,'1. '+first+' ./'+first+' bad.py:4').checks[0].passed,false);
});
test('number punctuation never absorbs the dot of a project-relative reference',()=>{
  const {questions}=fixture();
  for(const start of ['1. ./','1 ./','1) ./','1: ./','1. /tmp/project/','1. '])
    assert.equal(grade(questions,start+'bin/counter.py:12').checks[0].passed,true);
  assert.equal(grade(questions,'1. /bin/counter.py:12').checks[0].passed,false);
  const prior={mode:'hunt',rubric:'hunt-v1-a',score:0,events:[{kind:'answer',text:'1. ./bin/counter.py:12'}]};
  const fixed=require('../bench/hunt').corrected(prior);
  assert.equal(fixed.originalScore,0);
  assert.equal(fixed.score,1);
  assert.equal(prior.score,0);
});

test('hunt comparisons pair like layouts and give repeat runs equal weight per model',()=>{
  const {huntBatches,huntPairs}=require('../ui/analytics');
  const r={app:'hunt-all',model:'A',revision:'old',rubric:'hunt-v1-a',score:3,order:1};
  const [b,next,prior]=huntBatches([r,{...r,score:5},{...r,revision:'new',score:6,order:2},
    {...r,model:'B',revision:'new',score:9,order:2},{...r,rubric:'hunt-v1-b',order:3}]);
  assert.deepEqual(huntPairs(next,b),[]);
  assert.deepEqual(huntPairs(prior,next),[{model:'A',app:'hunt-all',before:4,after:6,change:2}]);
});
