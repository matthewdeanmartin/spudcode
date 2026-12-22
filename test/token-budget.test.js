'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const http=require('node:http');
const {budget,guard}=require('../src/spud/token-budget');
const {LocalModel}=require('../src/spud/model');
const {Session}=require('../src/spud/session');
const {adapter}=require('../src/spud/router');
const {watch}=require('../bench/save-grades');
const Applets=require('../ui/applets');

const reply=(output,message={content:'Done'},finish='stop')=>({message,finish,usage:{completion_tokens:output}});
const client=replies=>({id:'fake',provider:'local',seen:[],connect:async()=>'fake',async chat(m,t,s,sampling){this.seen.push(sampling.max_tokens);return replies.shift()}});

test('the budget caps each reply at what is left and stops at the limit',async()=>{
  const c=client([reply(300),reply(200)]),b=budget(c,500);
  assert.equal((await b.chat([],[])).budgetStop,undefined);
  assert.match((await b.chat([],[],null,{max_tokens:4000})).budgetStop,/limit/);
  assert.deepEqual(c.seen,[500,200]);
  await assert.rejects(b.chat([],[]),/limit reached/);
  for(const n of [0,499,1.5,'600',1e9])assert.throws(()=>budget(c,n));
});
test('missing usage is estimated so a silent server cannot run forever',async()=>{
  const b=budget(client([reply(undefined,{content:'x'.repeat(4000)})]),500);
  assert.ok((await b.chat([],[])).budgetStop);
  assert.equal(b.tokenBudget.estimated,true);
});
test('a session names the token limit as its stop reason, but a pass still counts',async()=>{
  const call=text=>({content:null,tool_calls:[{id:'1',type:'function',function:{name:'write_file',arguments:JSON.stringify({path:'app.js',content:text})}}]});
  const run=async(replies,ok)=>{
    const app=Applets.create('meeting','web');
    const tools=Applets.toolbox(app,async()=>{throw Error('unused')});
    tools.evaluatePublic=async()=>({ok,text:ok?'passed':'failed',checks:[{name:'one',passed:ok}]});
    tools.checkOnSave=()=>true;
    const session=new Session({model:budget(client(replies),500),tools,temporary:true,budgetMs:20000,maxTurns:6});
    return (await session.run('Build it')).reason;
  };
  assert.equal(await run([reply(500,call('function main(){return 1}'))],false),'token_limit');
  assert.equal(await run([reply(500,{content:'cut'},'length')],false),'token_limit');
  assert.equal(await run([reply(500,call('function main(){return 1}'))],true),'verified');
});
test('hosted requests stay inside the budget, the reservation and the model limits',async()=>{
  const ask=async(limits,max_tokens)=>{
    let body;
    const send=async(url,o)=>{body=JSON.parse(o.body);return {ok:true,status:200,json:async()=>({choices:[{message:{content:'ok'},finish_reason:'stop'}]})}};
    await adapter('a/b','key',send,limits).chat([{role:'user',content:'hi'}],[],undefined,{max_tokens});
    assert.equal('ceiling' in body,false);
    return body.max_tokens;
  };
  assert.equal(await ask({},900),900);
  assert.equal(await ask({max_tokens:400},900),400);
  assert.equal(await ask({ceiling:{output:300}},900),300);
  assert.ok(await ask({ceiling:{context:800}},900)<800);
});
test('streamed replies match plain ones and report tokens as they arrive',async t=>{
  let last;
  const pieces=[{role:'assistant'},{reasoning_content:'Plan'},{tool_calls:[{index:0,id:'c1',type:'function',function:{name:'write_file',arguments:''}}]},
    {tool_calls:[{index:0,function:{arguments:'{"path":"app.js",'}}]},{tool_calls:[{index:0,function:{arguments:'"content":"héllo"}'}}]}];
  const server=http.createServer((req,res)=>{
    let raw='';
    req.on('data',c=>raw+=c).on('end',()=>{
      const body=JSON.parse(raw);last=body;
      const usage={completion_tokens:42,prompt_tokens:7};
      if(!body.stream||body.model==='plain'){
        res.setHeader('content-type','application/json');
        return res.end(JSON.stringify({choices:[{message:{role:'assistant',content:'plain'},finish_reason:'stop'}],usage}));
      }
      res.setHeader('content-type','text/event-stream');
      const send=x=>'data: '+JSON.stringify(x)+'\n\n';
      const text=pieces.map(delta=>send({choices:[{delta}]})).join('')+(body.model==='cut'?'':send({choices:[{delta:{},finish_reason:'tool_calls'}]})+send({choices:[],usage})+'data: [DONE]\n\n');
      // Split inside a multibyte character and inside a line.
      const bytes=Buffer.from(text),at=bytes.indexOf(0xc3)+1;
      res.write(bytes.subarray(0,at));setTimeout(()=>res.end(bytes.subarray(at)),20);
    });
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>server.close());
  const make=id=>{const m=new LocalModel('http://127.0.0.1:'+server.address().port+'/v1',id);m.live=[];m.onProgress=p=>m.live.push(p);return m};
  const m=make('streams'),out=await m.chat([],[],AbortSignal.timeout(5000));
  assert.deepEqual(last.stream_options,{include_usage:true});
  assert.equal(out.finish,'tool_calls');assert.equal(out.usage.completion_tokens,42);
  assert.deepEqual(JSON.parse(out.message.tool_calls[0].function.arguments),{path:'app.js',content:'héllo'});
  assert.equal(out.message.reasoning_content,'Plan');
  assert.equal(m.live[0].tokens,1);assert.equal(m.live.at(-1),null);
  assert.equal((await make('plain').chat([],[],AbortSignal.timeout(5000))).message.content,'plain');
  await assert.rejects(make('cut').chat([],[],AbortSignal.timeout(5000)),/ended its reply early/);
});
test('saves are graded for the viewer once each and the best is kept',async()=>{
  let files={a:'0'};
  const session={},events=[],patches=[];
  const saves=watch({session,app:{project:{snapshot:()=>({...files})}},emit:e=>events.push(e),update:p=>patches.push(p),
    grade:async f=>[1,2,3].map(n=>({name:'Check '+n,passed:n<=Number(f.a)}))});
  for(const a of ['0','2','2','1']){files={a};await session.beforeTurn()}
  assert.deepEqual(events.map(e=>e.score),[2,1]);
  assert.deepEqual(events[0].failed,['Check 3']);
  assert.equal(patches.length,1);
  assert.equal(saves.finish(1).score,2);
  assert.equal(saves.finish(2),undefined);
  const quiet={};watch({session:quiet});assert.equal(quiet.beforeTurn,undefined);
});
test('benchmarks accept tokens and keep the time limit only as a guard',async t=>{
  const fs=require('node:fs'),path=require('node:path'),root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tokens-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  let options;
  const {Benchmarks}=require('../src/spud/benchmarks');
  const bench=new Benchmarks(root,async(c,s,a,o)=>{options=o;o.update({live:{tokens:4}});return {score:3,outputTokens:900}});
  const input={model:'m',app:'meeting-web',mode:'applet',shell:'tools'};
  assert.throws(()=>bench.start('http://127.0.0.1:8080/v1',{...input,tokens:10}));
  const {id}=bench.start('http://127.0.0.1:8080/v1',{...input,tokens:16000});
  await bench.done;
  const r=bench.read(id);
  assert.equal(options.tokenLimit,16000);assert.equal(options.budgetMs,guard('local')*1000);
  assert.equal(r.tokenLimit,16000);assert.equal('live' in r,false);
  assert.equal(require('../src/spud/metrics').summary(r).outputTokens,900);
});
