'use strict';
const {localPort, request} = require('../../containers/run');

class LocalModel {
  constructor(base, id) {
    this.port = localPort(base);
    this.id = id;
    this.endpoint = 'http://127.0.0.1:' + this.port + '/v1';
  }
  async models(signal) {
    const {status,body} = await request(this.port, null, AbortSignal.any([signal,AbortSignal.timeout(6000)]));
    if (status !== 200 || !Array.isArray(body.data)) throw Error('Cannot list local models');
    return body.data.map(m=>m.id).filter(id=>typeof id==='string' && id);
  }
  async connect(signal) {
    const ids = await this.models(signal);
    if (!this.id && ids.length===1) this.id = ids[0];
    if (!ids.includes(this.id)) throw Error('Select a served model with --model or /model. Available: '+ids.join(', '));
    return this.id;
  }
  async chat(messages, tools, signal) {
    const payload = {model:this.id, messages, stream:false};
    if (tools.length) payload.tools = tools;
    const {body,status} = await request(this.port,payload,signal);
    if (status!==200 || !body.choices?.[0]?.message)
      throw Error('Local inference failed ('+status+'): '+String(body.error?.message||'empty answer').slice(0,300));
    return {message:body.choices[0].message, finish:body.choices[0].finish_reason, usage:body.usage};
  }
}
module.exports={LocalModel};
