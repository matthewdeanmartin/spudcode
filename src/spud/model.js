'use strict';
const {localPort, request} = require('../../containers/run');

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
    const {body,status} = await request(this.port,payload,signal);
    if (status!==200 || !body.choices?.[0]?.message)
      throw Error('Local inference failed ('+status+'): '+String(body.error?.message||'empty answer').slice(0,300));
    const timing=body.timings;
    const output=body.usage?.completion_tokens??timing?.predicted_n;
    return {message:body.choices[0].message,finish:body.choices[0].finish_reason,
      usage:{...body.usage,completion_tokens:output},decodeTps:timing?.predicted_per_second};
  }
}
module.exports={LocalModel};
