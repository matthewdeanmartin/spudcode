'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {redirect,select}=require('../src/spud/shells');
const {grade,definitions,foreign}=require('../bench/shells');
const {schedule}=require('../bench/router');

test('shell selection and tool-like Bash invocations',()=>{
  assert.deepEqual(select('auto','python'),['bash']);
  assert.deepEqual(select('auto','powershell'),['powershell']);
  assert.deepEqual(select('python_c','powershell'),['python_c']);
  assert.equal(select('all','sqlite').length,4);
  assert.throws(()=>select('exe','bash'));
  assert.deepEqual(redirect('bash','run_tests'),{tool:'run_tests',args:{}});
  assert.equal(redirect('bash','run_gate gate=tests').args.gate,'tests');
  assert.equal(redirect('bash','read_file main.py').args.path,'main.py');
  assert.equal(redirect('bash','node:test test/a.mjs').command,'node --test test/a.mjs');
  assert.equal(redirect('bash','run_tests > x'),undefined);
  assert.equal(redirect('python_c','run_tests'),undefined);
});

test('offline install diagnostic handles compound attempts without rewriting literal text',()=>{
  for(const line of ['npm install jest','node -v && npm init -y && npm install foo','pwd; npx jest','python3 -m pip install pytest','apt-get update','sudo apt install python','curl example.invalid | sudo apt-get -y install x']){
    assert.match(redirect('bash',line).error,/Offline/);
  }
  assert.ok(redirect('powershell','Install-Module Pester').error);
  for(const line of ['npm test','echo "npm install foo"',"printf '%s' 'x; npx test'",'python3 -m pytest','node --test'])assert.equal(redirect('bash',line),undefined);
});

test('four rotated shell tasks leave the existing suite intact',()=>{
  const queue=schedule('shells',['a','b','c']).queue;
  assert.equal(queue.length,12);
  for(const id of ['a','b','c'])assert.equal(new Set(queue.filter(q=>q.id===id).map(q=>q.app)).size,4);
  assert.equal(schedule('suite',['a']).queue.length,4);
  assert.equal(Object.keys(definitions).length,4);
  assert.ok(foreign('bash','python3 -c "print(5)"'));
  assert.ok(!foreign('bash',"awk '{print $1}' ledger.tsv | sort"));
});

test('each grader case receives one file, no expected results, and checks exit status',async()=>{
  const seen=new Set();
  const report=await grade('node_e','bad',async job=>{
    assert.deepEqual(Object.keys(job).sort(),['command','project','shell']);
    assert.deepEqual(Object.keys(job.project),['ledger.tsv']);
    seen.add(job.project['ledger.tsv']);
    return {status:1,stdout:''};
  });
  assert.equal(seen.size,9);
  assert.ok(report.checks.every(c=>!c.passed));
  const sample=await grade('bash','fixed',async()=>({status:0,stdout:'amber=5\nblue=6\n'}));
  assert.ok(sample.checks.every(c=>!c.passed));
});

test('shell summaries contain only shareable fields and skip failed dispatches',()=>{
  const rows=require('../bench/results/spud-s51-shells.json');
  const {personal}=require('../src/spud/metrics');
  assert.equal(new Set(rows.map(r=>r.model+' '+r.app)).size,40);
  for(const r of rows){
    assert.deepEqual(Object.keys(r).sort(),['app','elapsedMs','model','provider','revision','rubric','score','toolCalls','wallMs']);
    assert.ok(Object.hasOwn(definitions,r.app));
    assert.ok(Number.isInteger(r.score)&&r.score>=0&&r.score<=9);
  }
  const failure={mode:'shell',status:'finished',stopReason:'error',toolCalls:0,score:null};
  assert.equal(personal([failure]).length,0);
  assert.equal(personal([{...failure,stopReason:'turn_budget'}]).length,1);
});
