'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {labels}=require('../scripts/suite-results.cjs');
const {published,personal}=require('../src/spud/metrics');
const {challengeScores,combinedRows,stages}=require('../ui/analytics');
const pilot=require('../ui/suite-runs.json');
const models=require('../bench/results/capability-v1.json').map(r=>r.model);
test('the pilot adds only the two new tasks, one redacted replay per model and task',async()=>{
  const names=await labels();
  assert.equal(pilot.length,20);
  for(const app of ['password','reader']){
    const rows=pilot.filter(r=>r.app===app);
    assert.deepEqual(rows.map(r=>r.model).sort(),[...models].sort());
    for(const row of rows){
      assert.equal(row.mode,'Adaptive');
      assert.equal(row.tag,'spud-s42');
      assert.deepEqual(row.checkNames,names[app]);
      assert.equal(row.checkNames.length,9);
      assert.equal(row.score,row.passed?.filter(Boolean).length??null);
      assert.ok(row.events.length>0);
      assert.doesNotMatch(JSON.stringify(row),/"(trace|initial|prompt|files|args|text|message|messages|content|command|stdout|stderr|inputText|outputText|actual|expected)":/);
    }
  }
});
test('pilot totals exclude historical tasks, including when historical filters change',()=>{
  const data=published(['runs','template-runs','skill-runs','tdd-runs','suite-runs'].flatMap(n=>require('../ui/'+n+'.json')));
  const groups=stages(data);
  const stage=groups.at(-1);
  assert.equal(stage.label,'S42 · Adaptive');
  const report=id=>challengeScores(groups,stage,['password','reader'],id);
  const board=report();
  assert.equal(board.length,10);
  assert.equal(board[0].total,18);
  const granite=board.find(r=>r.model.includes('granite'));
  assert.deepEqual(granite.previous.map(s=>s.points),[35,45]);
  assert.deepEqual(report('Neutral').map(r=>r.total),board.map(r=>r.total));
  assert.ok(report('Neutral').every(r=>r.previous.every(s=>s.n===1)));
  assert.equal(board.reduce((n,r)=>n+r.total,0),pilot.reduce((n,r)=>n+(r.score||0),0));
});
test('combined analytics suppresses only matching copies of published pilot attempts',()=>{
  const row=pilot[0],item={...row,provider:'openrouter',mode:'template',revision:row.build,status:'finished',started:1};
  const publishedRow=published([row]).at(-1);
  const local=personal([item,{...item,elapsedMs:item.elapsedMs+1},{...item,revision:'different'},{...item,provider:'local'}]);
  assert.deepEqual(combinedRows([publishedRow,...local]),[publishedRow,local[1],local[2]]);
});
test('partial submissions, missing attempts and unattempted tasks remain distinct',()=>{
  const a={app:'password',model:'x',status:'finished',mode:'template',score:9,started:1,revision:'abc'};
  const groups=stages(personal([a,{...a,score:7},{...a,app:'reader',score:null},{...a,model:'y'}]));
  const [x,y]=challengeScores(groups,groups[0],['password','reader']);
  assert.equal(x.total,8);
  assert.equal(x.cells[1].submitted,0);
  assert.equal(y.total,null);
});

test('the CLI pilot queue schedules each selected model exactly once for each new task',()=>{
  const {schedule}=require('../bench/router');
  const {queue,suite}=schedule('cli-pair',models);
  assert.ok(suite);
  assert.equal(queue.length,20);
  for(const id of models)assert.deepEqual(queue.filter(q=>q.id===id).map(q=>q.app).sort(),['password','reader']);
  assert.equal(schedule('suite',models).queue.length,40);
  assert.deepEqual(schedule('reader',[models[0]]),{suite:false,queue:[{id:models[0],app:'reader'}]});
});
