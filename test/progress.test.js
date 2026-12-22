'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {measure,attempts}=require('../ui/progress');
const change=(at,added,removed=0,path='app.js')=>({kind:'change',at,files:[{path}],diff:'Changed '+path+' @ 1\n'+'- a\n'.repeat(removed)+'+ b\n'.repeat(added)});

test('counts failed checks once and tracks the best save',()=>{
  const p=measure([{kind:'tool',name:'write_file',ok:true,automaticCheck:{ok:false}},{kind:'grade',score:7,total:9},
    {kind:'tool',name:'run_tests',ok:false},{kind:'grade',score:5,total:9},{kind:'check',gate:'syntax',ok:false}]);
  assert.equal(p.failed,2);assert.equal(p.odds,.2);
  assert.equal(p.grade.score,5);assert.equal(p.best.score,7);
  assert.equal(measure([{kind:'check',ok:false},{kind:'check',ok:true}]).odds,undefined);
});
test('estimates only the current reply, from its own speed and the last length',()=>{
  const events=[{kind:'input',at:0},{kind:'response',at:20000},{kind:'usage',ms:20000,output:200},{kind:'input',at:30000}];
  const live={tokens:50,first:32000,at:37000,target:'app.js'};
  const p=measure(events,{limit:16000,live,now:37000});
  assert.equal(p.used,250);
  assert.equal(p.reply.speed,10);assert.equal(p.reply.share,.25);assert.equal(p.reply.left,15000);
  assert.equal(measure(events,{limit:16000,live:{...live,tokens:300},now:62000}).reply.over,true);
  // Without a live count, the last reply's duration is the only guide.
  assert.equal(measure(events,{now:35000}).reply.left,15000);
  const first=measure(events.slice(0,1),{now:5000}).reply;
  assert.equal(first.first,true);assert.equal(first.left,undefined);
  assert.equal(measure(events.concat({kind:'stop',at:40000})).reply,undefined);
});
test('each try reports its own time and changed lines',()=>{
  const list=attempts([{kind:'task',at:0},{kind:'attempt',attempt:1,at:0},change(1000,4,1),{kind:'stop',reason:'deadline',at:5000},
    {kind:'attempt',attempt:2,at:5000},change(6000,2),change(7000,1,3,'style.css'),{kind:'response',at:8000}]);
  assert.deepEqual(list.map(t=>[t.number,t.ms,t.added,t.removed,t.files]),[[1,5000,4,1,1],[2,3000,3,3,2]]);
});
