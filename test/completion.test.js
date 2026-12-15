'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {bodyFor,stopCause,generator}=require('../containers/completion');
const {run,PASS_MS}=require('../containers/single-file');
const capacity={output:117964,context:131072};
const endpoint={tag:'test/bf16',status:0,context_length:131072,max_completion_tokens:117964};

function mock(t,post) {
  const original=global.fetch;
  t.after(()=>{global.fetch=original;});
  global.fetch=async(url,options)=>{
    if (url.endsWith('/endpoints')) {
      assert.equal(options.headers,undefined);
      return Response.json({data:{endpoints:[endpoint]}});
    }
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    const body=JSON.parse(options.body);
    assert.equal(body.stream,true);
    assert.deepEqual(body.provider,{only:['test'],allow_fallbacks:false});
    return post(options,body);
  };
}
function stream(text,finish='stop') {
  const chunks=[
    {choices:[{delta:{reasoning:'never recorded'}}]},
    {choices:[{delta:{content:text}}]},
    {choices:[{finish_reason:finish,delta:{}}]},
    {choices:[],usage:{completion_tokens:9000,prompt_tokens:17,completion_tokens_details:{reasoning_tokens:8997}}}
  ];
  const raw=': heartbeat\n\n'+chunks.map(c=>'data: '+JSON.stringify(c)+'\r\n\r\n').join('')+'data: [DONE]\n\n';
  return new Response(new ReadableStream({start(controller){
    for(const byte of Buffer.from(raw)) controller.enqueue(Uint8Array.of(byte));
    controller.close();
  }}));
}

test('source requests use provider capacity and leave local and long prompts to the server',()=>{
  assert.equal(bodyFor('a','test','code',capacity).max_tokens,117964);
  assert.equal(bodyFor('a','local','code',capacity).max_tokens,undefined);
  assert.equal(bodyFor('a','test','code',null).max_tokens,undefined);
  assert.equal(bodyFor('a','test','x'.repeat(14000),capacity).max_tokens,undefined);
  assert.equal(stopCause({finish:'length',input:400,output:8192},{context:262144,output:8192}),'endpoint_output_limit');
  assert.equal(stopCause({finish:'length',input:400,output:8192},{context:8592,output:8192}),'context_exhausted');
  assert.equal(stopCause({finish:'length'},capacity),'length_unknown');
});
test('stream records provider token details and visible bytes only',async t=>{
  mock(t,(_,body)=>{assert.equal(body.max_tokens,117964);return stream('é\n');});
  const trace=[];
  const reply=await generator({model:'a',provider:'test',key:'k',trace})('foo',AbortSignal.timeout(1000));
  assert.equal(reply.content,'é\n');
  assert.equal(trace[0].reasoningTokens,8997);
  assert.equal(trace[0].nonReasoningTokens,3);
  assert.equal(trace[0].visibleBytes,3);
  assert.doesNotMatch(JSON.stringify({reply,trace}),/never recorded/);
});

const job={model:'a',provider:'test',key:'k',mode:'draft',save:()=>{},
  task:{filename:'x.py',language:'Python',specification:'Print 1.'},
  grade:async()=>({score:3})};
test('truncated visible output is measured separately without acceptance or retry',async t=>{
  mock(t,()=>stream('print(1)\n','length'));
  const r=await run(job);
  assert.equal(r.attempts[0].partialGrade.score,3);
  assert.equal(r.selected,null);
  assert.equal(r.outcome.score,null);
  assert.equal(r.trace.length,1);
});
test('cloud pass aborts the active connection on the local clock',async t=>{
  assert.equal(PASS_MS,766000);
  let cancelled=false;
  mock(t,({signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>{
    cancelled=true;
    reject(signal.reason);
  })));
  const keep=setTimeout(()=>{},2000);
  t.after(()=>clearTimeout(keep));
  const r=await run({...job,budgetMs:50});
  assert.ok(cancelled);
  assert.equal(r.outcome.stop,'deadline');
  assert.equal(r.trace.length,1);
  assert.equal(r.outcome.score,null);
});

test('count a submitted zero separately from a missing or diagnostic score',()=>{
  const {summarize}=require('../bench/managed-metrics');
  const base={trace:[{ms:1,input:1,output:2,reasoningTokens:0,cost:0}],
    environment:{metrics:[{cpuMs:1,wallMs:2,peakBytes:1}]},wallMs:2};
  const {rows,totals}=summarize([
    {...base,selected:0,attempts:[{grade:{score:0}}]},
    {...base,selected:null,attempts:[{partialGrade:{score:3}}]},
    {...base,selected:0,attempts:[{grade:{score:8}}]}
  ]);
  assert.deepEqual(rows.map(r=>r.score),[0,null,8]);
  assert.equal(totals.meanDelivered,4);
  assert.equal(totals.gradedZero,1);
  assert.equal(totals.missing,1);
  assert.deepEqual(totals.partialScores,[3]);
});

test('midstream cancellation retains visible bytes and never persists reasoning text',async t=>{
  const abort=new AbortController();
  mock(t,()=>new Response(new ReadableStream({
    start(controller){
      const delta={reasoning:'private text',content:'print(1)'};
      controller.enqueue(new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta}]})+'\n\n'));
    },
    pull(controller){abort.abort();controller.error(abort.signal.reason);}
  })));
  const trace=[];
  const reply=await generator({model:'a',provider:'test',trace})('foo',abort.signal);
  assert.equal(reply.finish,'deadline');
  assert.equal(reply.content,'print(1)');
  assert.equal(trace[0].visibleBytes,8);
  assert.equal(trace[0].reasoningTokens,null);
  assert.doesNotMatch(JSON.stringify(trace),/private text/);
});
