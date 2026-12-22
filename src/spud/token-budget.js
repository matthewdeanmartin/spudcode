'use strict';
// Give every model the same number of output tokens, thinking included. Minutes
// favor fast computers: the same model finishes more work at 30 tokens a second
// than at 15. Tokens also track cost and charge models that ramble.
const standard=16000,range=[500,200000];
// Only catches hangs. The local guard allows 16,000 tokens at about 2 a second.
const guard=provider=>provider==='openrouter'?1800:7200;
function check(value){
  if(!Number.isInteger(value)||value<range[0]||value>range[1])
    throw Error('Choose '+range[0].toLocaleString('en-US')+' to '+range[1].toLocaleString('en-US')+' output tokens.');
  return value;
}
function budget(client,max){
  const state={max:check(max),used:0,estimated:false};
  const next=Object.create(client);
  next.tokenBudget=state;
  next.chat=async(messages,tools,signal,sampling)=>{
    const left=max-state.used;
    if(left<=0)throw Error('Output token limit reached.');
    const reply=await client.chat(messages,tools,signal,{...sampling,max_tokens:Math.min(sampling?.max_tokens??left,left)});
    let used=reply.usage?.completion_tokens;
    if(!Number.isFinite(used)||used<0){
      // Some servers omit usage. Four characters a token is close enough to stop on.
      used=Math.ceil(JSON.stringify(reply.message||{}).length/4);
      state.estimated=true;
    }
    state.used+=used;
    return state.used>=max?{...reply,budgetStop:'Output token limit reached.'}:reply;
  };
  return next;
}
module.exports={budget,check,guard,standard,range};
