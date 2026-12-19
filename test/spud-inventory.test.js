'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const calc=require('../ui/analytics');
const {inventory,campaignOf}=require('../src/spud/inventory');
const {summary}=require('../src/spud/metrics');
const {version}=require('../src/spud/revisions');
const {run}=require('../bench/applets');
const {create,toolbox}=require('../ui/applets');

const row=(model,app,score,id)=>({model,app,score,id,recording:id,source:'My runs',provider:'openrouter',
  elapsedMs:100,order:10,stage:'applet',revision:'unknown',campaign:'Test',rubric:'v1'});

test('historical grading adds separate stages without duplicating campaign scores',()=>{
  const old={...row('a','reader',5,'old'),source:'Published',stage:'Adaptive',order:6};
  const current={...row('a','reader',6,'today'),rubric:'v3'};
  const comparison=['Tools now','Whole files'].map((stage,i)=>({
    model:'a',app:'reader',score:7+i,originalScore:6,stage,order:7+i
  }));
  const {rows,history}=inventory({list:()=>[],link:rs=>rs},[old,current],[],[],
    [...comparison,{...comparison[0],model:'b',providerError:true}]);
  const data=calc.inventory(rows,history);
  assert.deepEqual(data.get(calc.allData).map(r=>r.score),[5,6]);
  const stages=calc.stages(data.get(calc.historyName));
  assert.deepEqual(stages.map(g=>g.name),['Adaptive','Tools now','Whole files']);
  assert.deepEqual(calc.trend(stages,'reader',null,true).map(p=>p.score),[5,7,8]);
});

test('datasets keep new tasks and local models, deduplicate shared recordings and preserve restricted views',()=>{
  const a=row('a','meeting-page',9,'recording-a');
  const b={...row('b','future-project',6,'recording-b'),provider:'local'};
  const study={...a,study:'Study',source:'Study'};
  const data=calc.inventory([a,b,study]);
  assert.deepEqual(data.get(calc.allData),[a,b]);
  assert.deepEqual(data.get('Campaign · Test'),[a,b]);
  assert.deepEqual(data.get('Study'),[study]);
  assert.deepEqual(data.get(calc.combined),[a]);
  assert.equal(calc.countModels(data.get(calc.allData)),2);
  assert.match(calc.csv([b]),/campaign/);
  assert.equal(campaignOf('spud-unknown',{}),undefined);
});
test('legacy archive observations without summaries survive and failed dispatch is counted once',()=>{
  const rows=[{...row('a','meeting-page',9,'a'),mode:'applet',status:'finished'},
    {...row('b','other',null,'b'),status:'finished',providerError:true,stopReason:'error'}];
  const data=inventory({list:()=>rows,link:rs=>rs},[],[],[rows[1]]);
  assert.deepEqual(data.rows.map(r=>r.recording),['a']);
  assert.equal(data.excluded,1);
  assert.equal(data.rows[0].revision,'unknown');
});
test('model and combined frontier can pool across builds while preserving individual attempts and incomplete models',()=>{
  const a=row('a','meeting-web',9,'a1'),b={...a,id:'a2',score:5,order:20,revision:'changed'};
  const c=row('a','meeting-python',8,'a3'),d=row('b','meeting-web',8,'b1');
  const rows=[a,b,c,d];
  assert.deepEqual(calc.policy(rows,'latest'),[b,c,d]);
  assert.deepEqual(calc.policy(rows,'best'),[a,c,d]);
  assert.equal(calc.policy([a,{...b,rubric:'v2'}],'best').length,2);
  assert.equal(calc.pooled(rows).apps['meeting-web'].get('a').score,7);
  assert.equal(calc.frontier(calc.pooled(rows),'meeting-web',true).length,3);
  const set=calc.suites(rows).find(s=>s.id.startsWith('across-'));
  assert.equal(set.complete,1);
  const totals=calc.suiteFrontier(set);
  assert.equal(totals.items.find(r=>r.model==='b').reason,'Incomplete');
  assert.equal(totals.items.find(r=>r.model==='a').score,15);
});
test('milestones match the final artifact without sending private source to the report',()=>{
  const files={'app.wat':'private artifact'};
  const events=[{kind:'start',at:4},{seq:2,kind:'change',at:8,after:version(files),files:[{path:'app.wat'}]}];
  const result=summary({score:9,mode:'applet',files,events,elapsedMs:10});
  assert.deepEqual(result.milestones.matchingSave,{seq:2,ms:4,after:6});
  assert.ok(!JSON.stringify(result).includes('private artifact'));
});
test('browser tools adapt to failures and restrict reviews to a single critique',async()=>{
  const app=create('meeting','page');
  const execute=async job=>({width:job.width,values:[24000],findings:[]});
  const off=toolbox(app,execute,false),plain=toolbox(app,execute,true);
  assert.match(off.advice('bash',{},{}),/No shell/);
  assert.match(plain.advice('bash',{}, {exit:127}),/python3 -c.*unavailable/);
  const tools=toolbox(app,execute,true,true,{inspect:true,review:async report=>'review '+report});
  assert.match(tools.advice('bash',{}, {exit:127}),/Use node -e/);
  assert.match((await tools.execute('review_ui',{})).text,/375.*900/);
  await assert.rejects(tools.execute('review_ui',{}),/Review used/);
});
test('only the vision menu adds ephemeral rendered images to the next model request',async()=>{
  for(const shell of ['ui','vision']){
    const sent=[];
    const model={connect:async()=>'fake',chat:async messages=>{
      sent.push(JSON.stringify(messages));
      return {message:sent.length===1?{role:'assistant',tool_calls:[{id:'a',type:'function',function:{name:'inspect_ui',arguments:'{}'}}]}:{role:'assistant',content:'done'}};
    }};
    const answer=await run({task:'meeting',target:'page',id:'fake',shell},model,async job=>{
      if(!job.inspect)return job.inputs.map(()=>0);
      assert.deepEqual(job.inputs,[[6,30,8000]]);
      return {width:job.width,findings:[],values:[24000],image:job.vision?'data:image/jpeg;base64,TEST':undefined};
    });
    assert.equal(answer.stopReason,'answered');
    assert.equal(sent.length,2);
    assert.equal(sent[1].includes('data:image'),shell==='vision');
    assert.ok(sent[1].includes('375'));
    assert.ok(!JSON.stringify(answer).includes('data:image'));
  }
});
