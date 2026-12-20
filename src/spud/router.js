'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {parseEnv}=require('node:util');
const {rate,baseline}=require('./projection');
const endpoint='https://openrouter.ai/api/v1';
function disabled(env){return !!(env.CI || env.GITHUB_ACTIONS || env.GITHUB_RUN_ID)}
function adapter(id,key,send=fetch,limits={}){
  const trace=[];
  return {id,provider:"openrouter",endpoint,trace,connect:async()=>id,async chat(messages,tools,signal,sampling){
    const params={...require('./tuning').sampling(sampling,true),...limits};
    let response;
    try{response=await send('https://openrouter.ai/api/v1/chat/completions',{
      method:'POST',redirect:'error',signal,
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({...params,model:id,messages,...(tools.length?{tools}:{}),stream:false})
    });
    }catch(e){
      trace.push({failure:signal?.aborted?'aborted':'network'});
      if(signal?.aborted)throw e;
      throw Error('OpenRouter connection interrupted');
    }
    const body=await response.json().catch(()=>({}))||{};
    if(response.ok&&JSON.stringify(body).includes(key))throw Error('Credential in provider response. Discarded.');
    const choice=body.choices?.[0];
    trace.push({status:response.status,...(params.max_tokens?{limit:params.max_tokens}:{}),
      ...(params.reasoning?.effort?{effort:params.reasoning.effort}:{}),
      ...(!response.ok||choice?.finish_reason==='error'?{failure:'provider'}:!choice?.message?{failure:'invalid response'}:{}),provider:body.provider,generationId:body.id,finish:choice?.finish_reason,
      tokens:body.usage?.completion_tokens,cost:body.usage?.cost,
      ...(Number.isFinite(body.usage?.completion_tokens_details?.reasoning_tokens)?
        {reasoningTokens:body.usage.completion_tokens_details.reasoning_tokens}:{})});
    if(!response.ok||!choice?.message||choice.finish_reason==='error')
      throw Error('OpenRouter failure '+response.status+' code '+Number(body.error?.code||choice?.error?.code||0));
    return {message:choice.message,finish:choice.finish_reason,usage:body.usage};
  }};
}

function config(env=process.env,root=path.resolve(__dirname,'../..')){
  if(disabled(env))return {disabled:true};
  const values={};
  for(const [label,file] of [['environment',null],['.env',path.join(root,'.env')],['../.env',path.join(root,'../.env')]]){
    let data=env;
    if(file){
      try{data=parseEnv(fs.readFileSync(file,'utf8'))}catch{continue}
    }
    const key=(data.OPENROUTER_API_KEY||data.OPENROUTER||'').trim();
    if(!values.key&&key){values.key=key;values.source=label}
    if(!values.graniteTps&&data.SPUD_GRANITE_TPS)values.graniteTps=Number(data.SPUD_GRANITE_TPS);
    values.model||=data.SPUD_OPENROUTER_MODEL||data.OPENROUTER_MODEL;
  }
  return values;
}
class Router{
  #settings;
  #send;
  constructor(settings=config(),send=fetch){
    this.#settings=settings;
    this.graniteTps=Number.isFinite(settings.graniteTps)&&settings.graniteTps>=0.01&&settings.graniteTps<=10000?settings.graniteTps:baseline;
    this.#send=send;
  }
  status(){
    const {key,source,model,disabled}=this.#settings;
    return {graniteTps:this.graniteTps,ready:!!key&&!disabled,source,model,disabled:!!disabled};
  }
  ensure(){
    if(this.#settings.disabled)throw Error('OpenRouter is disabled in CI.');
    if(!this.#settings.key)throw Error('Set OPENROUTER_API_KEY in .env or ../.env, then retry setup or restart SpudCode.');
  }
  async models(signal,editingMode){
    this.ensure();
    if(!this.ids||this.until<=Date.now()){
      const r=await this.#send(endpoint+'/models',{redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
      if(!r.ok)throw Error('OpenRouter catalog unavailable (HTTP '+r.status+').');
      const {data}=await r.json();
      const chat=data.filter(m=>!m.id.endsWith(':batch')&&(!m.architecture?.output_modalities||m.architecture.output_modalities.includes('text')));
      this.catalog=new Map(chat.map(m=>[m.id,m]));
      this.textIds=chat.map(m=>m.id).sort();
      this.ids=chat.filter(m=>m.supported_parameters?.includes('tools')).map(m=>m.id).sort();
      this.until=Date.now()+300000;
    }
    const ids=editingMode==='whole-files'?this.textIds:this.ids;
    if(!ids.length)throw Error(editingMode==='whole-files'?'No text models available.':'No tool-capable models available.');
    return ids;
  }
  client(id=this.#settings.model,limits){
    this.ensure();
    if(typeof id!=='string'||!id.trim())throw Error('Choose an OpenRouter model.');
    const router=this;
    return {provider:'openrouter',endpoint,id,get graniteTps(){return rate(router.graniteTps)},trace:[],models:(signal,mode)=>router.models(signal,mode),
      async connect(signal,mode){
        if(!(await this.models(signal,mode)).includes(this.id))throw Error(mode==='whole-files'?'Choose an available text model.':'Choose a tool-capable OpenRouter model.');
        return this.id;
      },
      async chat(messages,tools,signal,sampling){
        const client=adapter(this.id,router.#settings.key,router.#send,limits);
        try{return await client.chat(messages,tools,signal,sampling)}
        finally{this.trace.push(...client.trace)}
      },
      forModel:model=>router.client(model,limits)
    };
  }
}
module.exports={Router,config,disabled,adapter};
