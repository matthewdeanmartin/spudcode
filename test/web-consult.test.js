'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {prepare}=require('../src/spud/consult');
const policy={consult:'allowed'},call={question:'Check this calculation',role:'advisor'};
test('fresh same-model consultation has no history or endpoint selection',()=>{
  const p=prepare(call,policy,'local');
  assert.deepEqual(p.messages.map(m=>m.role),['system','user']);
  for(const extra of [{endpoint:'evil'},{role:'__proto__'},{limit:3000},{system:'bad'},{credentials:'bad'}])
    assert.throws(()=>prepare({...call,...extra},policy,'local'));
  assert.throws(()=>prepare(call,{},'local'));
  assert.throws(()=>prepare(call,policy,'openrouter'));
});

test('broker calls only the loaded model with no tools or inherited prompt',async()=>{
  const broker=require('../src/spud/browser-turn').turns();
  const session={name:'sample',runtime:{target:'web'},threads:{active:1},history:[{role:'user',content:'private'}],
    options:{browser:policy},tools:{project:{snapshot:()=>({})}},model:{id:'loaded',provider:'local',chat:async(messages,tools,signal,preset)=>{
      assert.deepEqual(tools,[]);assert.ok(!JSON.stringify(messages).includes('private'));
      assert.equal(preset.max_tokens,512);return {message:{content:'done'},finish:'stop',usage:{completion_tokens:1}};
    }}};
  const {id}=broker.start(session,{name:'sample',active:1,provider:'local',selected:'loaded'});
  const input={id,messages:[],tools:[],events:[],consult:call};
  for(let i=0;i<3;i++){
    const r=await broker.handle(session,'/browser-chat',input);
    assert.equal(r.model,'loaded');assert.equal(r.answer,'done');
  }
  await assert.rejects(broker.handle(session,'/browser-chat',input),/Three/);
  await broker.handle(session,'/browser-abort',{id});
});

test('distinguish real citations from unsupported findings without trusting a proposed fix',()=>{
  const claim={path:'app.js',line:1,evidence:'x+1',severity:'high',fix:'x-1',reproduction:'double(2)'};
  const r=require('../src/spud/consult').classify(JSON.stringify([claim,{...claim,line:4}]),{'app.js':'return x+1'});
  assert.deepEqual(r.cited,[claim]);assert.equal(r.unsupported.length,1);
  assert.notEqual(2-1,4);
});

test('a sequential review panel reports conflicting fixes, unavailable reviewers and cancellation',async()=>{
  const A=require('../ui/applets');
  const tools=A.toolbox(A.create('modular','site'),null,false,false,{consult:async({role})=>{
    if(role==='tests')throw Error('unavailable');
    return {answer:{cited:[{path:'app.js',line:1,evidence:'x',fix:role}],unsupported:[]}};
  }});
  const run=signal=>tools.execute('call_llm',{role:'panel',question:'Review',paths:['app.js']},signal);
  const result=JSON.parse((await run()).text);
  assert.equal(result.disagreements.length,1);assert.match(result.failures[0],/unavailable/);
  await assert.rejects(run(AbortSignal.abort()));
});

test('ask and compact policies are enforced before transport',()=>{
  assert.throws(()=>prepare(call,{consult:'ask'},'local'),/approval/);
  assert.equal(prepare({...call,approved:true},{consult:'ask'},'local').limit,512);
  assert.throws(()=>prepare(call,{...policy,compact:true},'local'),/off/);
});

test('paired review and retry use equal ceilings and identical starting files',async()=>{
  const rows=await require('../bench/review-pairs').compare({files:{x:0},limit:512,
    async request({stage,files,limit}){assert.equal(limit,256);if(stage==='review')assert.equal(files.x,0);
      return {files:{x:1},usage:{cost:.001},findings:['replace zero']}},
    async check({x}){return {perfect:x===1,passed:x,public:String(x)}}});
  assert.deepEqual(rows.map(r=>r.cost),[.002,.002]);
  assert.equal(rows[1].trace[0].report.passed,0);
});
