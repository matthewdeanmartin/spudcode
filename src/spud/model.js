'use strict';
const {localPort, request} = require('./local-http');

// Rebuild one reply from streamed pieces and report how much has arrived.
function collector(onProgress){
  const message={role:'assistant',content:null},calls=[],started=Date.now();
  let finish,usage,timings,tokens=0,size=0,first,last=0;
  const grow=(key,text)=>{
    if((size+=text.length)>4194304)throw Error('Oversized model response');
    message[key]=(message[key]||'')+text;
  };
  function target(){
    const args=calls.at(-1)?.function.arguments;
    if(args)return /"path"\s*:\s*"([^"]{1,120})"/.exec(args)?.[1];
    return [...(message.content||'').matchAll(/(?:^|\n)([\w./-]{1,120}\.\w{1,8})[ \t]*\n`{3}/g)].at(-1)?.[1];
  }
  return {
    add(e){
      if(e.error)throw Error('Local inference failed: '+String(e.error.message||e.error).slice(0,300));
      if(e.usage)usage=e.usage;
      if(e.timings)timings=e.timings;
      const choice=e.choices?.[0],delta=choice?.delta;
      if(choice?.finish_reason)finish=choice.finish_reason;
      if(!delta)return;
      for(const key of ['content','reasoning_content','reasoning'])if(typeof delta[key]==='string'&&delta[key])grow(key,delta[key]);
      for(const part of delta.tool_calls||[]){
        const i=part.index??Math.max(0,calls.length-1);
        const call=calls[i]??={id:part.id,type:'function',function:{name:'',arguments:''}};
        if(part.id)call.id=part.id;
        call.function.name+=part.function?.name||'';
        const text=part.function?.arguments;
        if(text!=null)call.function.arguments+=typeof text==='string'?text:JSON.stringify(text);
        if((size+=String(text||'').length)>4194304)throw Error('Oversized model response');
      }
      if(!Object.keys(delta).some(k=>k!=='role'&&delta[k]))return;
      // Local servers send about one token in each piece.
      tokens++;
      const now=Date.now();
      first??=now;
      if(now-last>=300){last=now;onProgress({tokens,started,first,at:now,target:target(),thinking:!message.content&&!calls.length})}
    },
    body(){
      if(!finish)throw Error('The local server ended its reply early.');
      if(calls.length)message.tool_calls=calls.filter(Boolean);
      return {choices:[{message,finish_reason:finish}],usage:usage||{completion_tokens:tokens},timings};
    }
  };
}
class LocalModel {
  constructor(base, id) {
    this.port = localPort(base);
    this.id = id;
    this.endpoint = 'http://127.0.0.1:' + this.port + '/v1';
  }
  async models(signal) {
    let response;
    try{
      response=await request(this.port,null,AbortSignal.any([signal,AbortSignal.timeout(6000)]));
    }catch(e){
      signal.throwIfAborted();
      if(e.name==='AbortError')throw Error('The local server did not respond within six seconds.');
      if(e instanceof SyntaxError)throw Error('Expected JSON from /v1/models. Check the server type and port.');
      throw Error('Cannot reach '+this.endpoint+'. Start the server or check its port.');
    }
    const {status,body}=response;
    if(status===401||status===403)throw Error('This server requires authorization. Only local servers without API keys are supported.');
    if(status!==200||!Array.isArray(body?.data)||body.data.some(m=>typeof m?.id!=='string'||!m.id.trim()))
      throw Error('Incompatible /v1/models response (HTTP '+status+'). Check the OpenAI-compatible endpoint.');
    return [...new Set(body.data.map(m=>m.id))];
  }
  async connect(signal) {
    const ids = await this.models(signal);
    if (!this.id && ids.length===1) this.id = ids[0];
    if (!ids.includes(this.id)) throw Error('Select a served model with --model or /model. Available: '+ids.join(', '));
    return this.id;
  }
  async chat(messages, tools, signal, sampling) {
    const payload = {...require('./tuning').sampling(sampling),model:this.id, messages, stream:false};
    if (tools.length) payload.tools = tools;
    let reply;
    if(this.onProgress){
      const parts=collector(this.onProgress);
      Object.assign(payload,{stream:true,stream_options:{include_usage:true}});
      try{
        reply=await request(this.port,payload,signal,undefined,e=>parts.add(e));
        if(reply.streamed)reply.body=reply.status===200?parts.body():{};
      }finally{this.onProgress(null)}
    }else reply=await request(this.port,payload,signal);
    const {body,status}=reply;
    if (status!==200 || !body.choices?.[0]?.message)
      throw Error('Local inference failed ('+status+'): '+String(body.error?.message||'empty answer').slice(0,300));
    const timing=body.timings;
    const output=body.usage?.completion_tokens??timing?.predicted_n;
    return {message:body.choices[0].message,finish:body.choices[0].finish_reason,
      usage:{...body.usage,completion_tokens:output},decodeTps:timing?.predicted_per_second};
  }
}
module.exports={LocalModel};
