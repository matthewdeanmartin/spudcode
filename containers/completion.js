'use strict';
// Source-only jobs. The tool relay has a different response contract.
const {request}=require('./run');
const url='https://openrouter.ai/api/v1';

async function limits(model,provider,signal) {
  // No credentials or prompt data are needed for the public catalog.
  try {
    const resp=await fetch(url+'/models/'+model+'/endpoints',{
      signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]),redirect:'error'});
    if (!resp.ok) return null;
    const {data}=await resp.json();
    const routes=data.endpoints.filter(e=>e.tag.split('/')[0]===provider && e.status===0);
    const route=routes.find(e=>! /\/(priority|flex|fast)$/.test(e.tag)) || routes[0];
    if (route) return {tag:route.tag,context:route.context_length,output:route.max_completion_tokens};
  } catch {
    signal.throwIfAborted();
  }
  return null;
}

function bodyFor(model,provider,prompt,capacity) {
  const body={model,messages:[{role:'user',content:prompt}],stream:provider!=='local'};
  if (body.stream) {
    body.provider={only:[provider],allow_fallbacks:false};
    // Use the advertised ceiling when there is clearly room for it.
    // For long inputs let the server calculate remaining tokens using its
    // tokenizer and chat template. Never cap by an estimated prompt count.
    if (Number.isSafeInteger(capacity?.output) && capacity.output>0 &&
        capacity.context-capacity.output>=Buffer.byteLength(prompt)+256)
      body.max_tokens=capacity.output;
  }
  return body;
}

function recordUsage(event,usage) {
  if (!usage) return;
  event.input=usage.prompt_tokens;
  event.output=usage.completion_tokens;
  event.cost=usage.cost;
  const details=usage.completion_tokens_details;
  event.reasoningTokens=details?.reasoning_tokens??null;
  if (Number.isSafeInteger(event.reasoningTokens) && event.output>=event.reasoningTokens)
    event.nonReasoningTokens=event.output-event.reasoningTokens;
}
function stopCause(event,capacity) {
  if (event.finish!=='length') return event.finish;
  if (capacity?.context && event.input+event.output>=capacity.context) return 'context_exhausted';
  if (capacity?.output && event.output>=capacity.output) return 'endpoint_output_limit';
  return 'length_unknown';
}

// Read OpenRouter's one-choice SSE stream. Count reasoning usage from
// provider metadata only. Never save or promote reasoning deltas.
async function readStream(response,event,content) {
  const decoder=new TextDecoder();
  let buffer='';
  for await(const chunk of response.body) {
    buffer+=decoder.decode(chunk,{stream:true});
    let nl;
    while ((nl=buffer.indexOf('\n'))!==-1) {
      const line=buffer.slice(0,nl).trim();
      buffer=buffer.slice(nl+1);
      if (!line.startsWith('data:')) continue;
      const data=line.slice(5).trim();
      if (data==='[DONE]') return;
      const json=JSON.parse(data);
      const choice=json.choices?.[0];
      if (json.error || choice?.error) throw new Error('provider_stream_error');
      if (json.provider) event.provider=json.provider;
      if (choice?.finish_reason) event.finish=choice.finish_reason;
      if (choice?.native_finish_reason) event.nativeFinish=choice.native_finish_reason;
      if (typeof choice?.delta?.content==='string') content.push(choice.delta.content);
      if (json.usage) recordUsage(event,json.usage);
    }
    if (buffer.length>4194304) throw new Error('invalid_stream_frame');
  }
}

function generator({model,provider,key,port,trace}) {
  let capacity;
  return async (prompt,signal)=>{
    signal.throwIfAborted();
    if (capacity===undefined) capacity=port ? null : await limits(model,provider,signal);
    signal.throwIfAborted();
    const body=bodyFor(model,port?'local':provider,prompt,capacity);
    const event={toolsOffered:0,max:body.max_tokens??null,capacity,reasoningTokens:null,
      promptBytes:Buffer.byteLength(prompt)};
    trace.push(event);
    const content=[];
    const start=performance.now();
    try {
      if (port) {
        const response=await request(port,body,signal);
        event.status=response.status;
        const choice=response.body.choices?.[0];
        event.finish=choice?.finish_reason;
        recordUsage(event,response.body.usage);
        if (typeof choice?.message?.content==='string') content.push(choice.message.content);
      } else {
        const response=await fetch(url+'/chat/completions',{
          method:'POST',redirect:'error',signal,
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
          body:JSON.stringify(body)
        });
        event.status=response.status;
        if (response.ok) await readStream(response,event,content);
        else await response.body?.cancel();
      }
      if (event.status!==200) throw new Error('http_'+event.status);
      if (!event.finish) throw new Error('incomplete_stream');
    } catch (err) {
      event.error=signal.aborted?'deadline':err.message;
      if (!signal.aborted) throw err;
      event.finish='deadline';
    } finally {
      event.ms=Math.round(performance.now()-start);
      event.visibleBytes=Buffer.byteLength(content.join(''));
      event.stopCause=event.error||stopCause(event,capacity);
    }
    return {finish:event.finish,content:content.join('')};
  };
}

module.exports={bodyFor,generator,limits,stopCause,readStream};
