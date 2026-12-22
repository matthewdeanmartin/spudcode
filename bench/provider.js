'use strict';
// Retry only the interrupted model request, never tools already dispatched.
function retryBusy(client,sleep=require('node:timers/promises').setTimeout,rateLimit=true){
  const chat=client.chat.bind(client);
  client.chat=async(messages,schemas,signal,...rest)=>{
    let waits=0,retried=false;
    for(;;){
      signal?.throwIfAborted();
      try{return await chat(messages,schemas,signal,...rest)}
      catch(e){
        const match=/^OpenRouter failure (\d+) code (\d+)$/.exec(e.message);
        if(!match||signal?.aborted)throw e;
        const code=Number(match[1])===200?Number(match[2]):Number(match[1]);
        let delay;
        if(rateLimit&&code===429&&waits<3)delay=[5000,15000,30000][waits++];
        else if(!retried&&[502,503,504].includes(code)){retried=true;delay=1000}
        else throw e;
        const item=client.trace?.at(-1);
        if(item)Object.assign(item,{retryMs:delay,errorCode:code});
        await sleep(delay,undefined,{signal});
      }
    }
  };
  return client;
}
function harnessLimit(run){
  if(run.stopReason!=='error')return;
  const text=run.events?.findLast(e=>e.kind==='error')?.text;
  if(text==='Pilot input limit')return 'harness input limit';
  if(text==='Insufficient budget for a full request')return 'harness spend limit';
}
function interrupted(run){
  if(harnessLimit(run))return false;
  return run.stopReason==='error'&&(run.providerError||run.events?.some(e=>
    e.kind==='response'&&e.failed||e.kind==='error'&&/^OpenRouter failure /.test(e.text)));
}
function emptySession(run){
  if(run.stopReason!=='empty'||run.toolCalls||run.events?.some(e=>e.kind==='change'))return false;
  const replies=run.events?.filter(e=>e.kind==='response')||[];
  return replies.length>=3&&replies.every(({message:m,failed,finish})=>m&&!failed&&finish==='stop'&&
    (m.content==null||typeof m.content==='string'&&!m.content.trim())&&!m.tool_calls?.length&&!m.refusal&&!m.reasoning&&!m.reasoning_content);
}
function diagnostics(run){
  const rows=run.trace?.length?run.trace:(run.events||[]).filter(e=>e.kind==='usage').map(e=>({
    tokens:e.output,reasoningTokens:e.reasoning,finish:e.finish,limit:e.limit}));
  const issues=[];
  let reasoning,output;
  for(const t of rows){
    if(Number.isFinite(t.tokens))output=(output||0)+t.tokens;
    if(Number.isFinite(t.reasoningTokens))reasoning=(reasoning||0)+t.reasoningTokens;
    if(t.failure||t.status>=400||t.finish==='error')issues.push(t.failure||'provider');
    else if(t.finish==='length'){
      const limit=t.limit??run.tuning?.sampling?.max_tokens;
      issues.push(require('../src/spud/events').lengthCause(t.tokens,t.reasoningTokens,limit));
    }else if(t.finish==='content_filter')issues.push('content filter');
  }
  if(harnessLimit(run))issues.push(harnessLimit(run));
  else if(['cancelled','deadline','token_limit','turn_budget','tool_budget','spend_limit','error'].includes(run.stopReason))issues.push(run.stopReason);
  return {output,reasoning,issues:[...new Set(issues)],cutoffs:rows.filter(t=>t.finish==='length').length};
}
function account(run){
  if(run.trace?.length||run.events?.some(e=>e.kind==='usage'))run={...run,diagnostics:diagnostics(run)};
  if(harnessLimit(run))return {...run,providerError:false,harnessLimit:harnessLimit(run),score:null,partialScore:run.partialScore??run.score};
  if(run.noResponse||emptySession(run))return {...run,noResponse:true,score:null,partialScore:run.partialScore??run.score};
  if(!interrupted(run))return run;
  return {...run,providerError:true,score:null,partialScore:run.partialScore??run.score};
}
module.exports={diagnostics,retryBusy,interrupted,account};
