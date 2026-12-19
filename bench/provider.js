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
function interrupted(run){
  return run.stopReason==='error'&&(run.providerError||run.events?.some(e=>
    e.kind==='response'&&e.failed||e.kind==='error'&&/^OpenRouter failure /.test(e.text)));
}
function emptySession(run){
  if(run.stopReason!=='empty'||run.toolCalls||run.events?.some(e=>e.kind==='change'))return false;
  const replies=run.events?.filter(e=>e.kind==='response')||[];
  return replies.length>=3&&replies.every(({message:m,failed,finish})=>m&&!failed&&finish==='stop'&&
    (m.content==null||typeof m.content==='string'&&!m.content.trim())&&!m.tool_calls?.length&&!m.refusal&&!m.reasoning&&!m.reasoning_content);
}
function account(run){
  if(run.noResponse||emptySession(run))return {...run,noResponse:true,score:null,partialScore:run.partialScore??run.score};
  if(!interrupted(run))return run;
  return {...run,providerError:true,score:null,partialScore:run.partialScore??run.score};
}
module.exports={retryBusy,interrupted,account};
