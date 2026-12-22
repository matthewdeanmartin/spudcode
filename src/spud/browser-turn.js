'use strict';
const {randomUUID}=require('node:crypto');
const {digest}=require('./revisions');
const {messages}=require('./schema');
const Applets=require('../../ui/applets');
const continuation=require('./continuation');

// A browser owns execution. The server brokers inference and commits a validated
// snapshot to the same project and session which started the turn.
function turns(){
  let lease;
  function release(){
    if(!lease)return;
    const {session,timer,controller}=lease;
    lease=null;
    clearTimeout(timer);
    session.active=null;
    controller.abort();
  }
  function start(session,input){
    if(lease||session.active||session.saveError||!session.runtime||session.runtime.target==='docker'||
       session.name!==input.name||(session.threads?input.active!==session.threads.active:
         !session.temporary||!session.tempId||input.tempId!==session.tempId)||
       !input.check&&((session.model.provider||'local')!==input.provider||session.model.id!==input.selected||
       !session.model.id||input.endpoint!==session.model.endpoint))throw Error('Refresh the browser session and select a model.');
    const loop=require('./session').validateLoop(input.loop,session.strategy,!input.check&&session.canLoop);
    const files=session.tools.project.snapshot();
    const resume=input.extend?continuation.extend(session,input.extend):null;
    if(resume&&(loop||input.check))throw Error('Continue in a single attempt.');
    const controller=session.active=new AbortController();
    const settings=resume?.settings||session.options?.browser||{};
    const id=randomUUID(),timer=setTimeout(release,loop?(loop.minutes*loop.tries+3)*60000:settings.minutes?(settings.minutes+3)*60000:16*60*1000);
    timer.unref();
    controller.signal.addEventListener('abort',release,{once:true});
    lease={id,session,settings,loop,started:Date.now(),prior:resume?.offer,tokens:resume?resume.tokens:settings.tokens,callCount:0,output:0,attempt:1,requests:0,spent:0,check:!!input.check,timer,controller,hash:digest(files),token:session.diskToken?.(),events:[],busy:false};
    if(resume){
      const thread=(session.threads||session.temporary).current;
      delete thread.offer;
      session.persist?.();
      if(session.saveError){release();throw Error(session.saveError)}
      lease.token=session.diskToken?.();
    }
    return {id,files,loop,continued:resume?.offer,skills:require('./skills').browserSkills(settings),runtime:session.runtime,history:messages(session.history),strategy:session.strategy,
      options:resume?{...session.options,browser:settings}:session.options,tuning:session.tuning,adaptive:session.adaptive,graniteTps:session.model.graniteTps};
  }
  async function handle(session,path,input){
    const l=lease;
    if(!l||l.id!==input.id||session!==l.session)throw Error('Browser turn expired or changed.');
    if(path==='/browser-abort'){release();return {}}
    if(l.busy&&(path==='/browser-save'||l.loop&&input.attempt>l.attempt)){
      // A timed-out client can drop its fetch before the model broker finishes.
      l.interrupt.abort();
      await l.idle;
      if(lease!==l)throw Error('Browser turn expired or changed.');
    }
    if(l.busy)throw Error('A browser request is in progress');
    if(!Array.isArray(input.events)||input.events.some(e=>typeof e?.kind!=='string'||!Number.isFinite(e.at)))throw Error('Invalid browser events');
    if(path==='/browser-chat'){
      if(l.check||!Array.isArray(input.messages)||!Array.isArray(input.tools))throw Error('Invalid browser request');
      if(l.stop)throw Error(l.stop);
      const child=input.consult?require('./consult').prepare(input.consult,l.settings,session.model.provider):null;
      if(child){
        if((l.children||0)>=3)throw Error('Three consultations already used.');
        l.children=(l.children||0)+1;
      }
      if(l.loop){
        const n=input.attempt;
        if(!Number.isInteger(n)||n<l.attempt||n>l.loop.tries)throw Error('Invalid Ralph try.');
        if(n>l.attempt){l.attempt=n;l.requests=0}
      }
      if(l.requests>=(l.settings.turns||24))throw Error('Task turn limit reached.');
      l.requests++;l.callCount++;
      l.busy=true;
      l.interrupt=new AbortController();
      let done;
      l.idle=new Promise(resolve=>{done=resolve});
      try{
        l.events.push(...input.events);
        const base=session.tuning?.sampling,started=Date.now();
        const sampling=l.tokens?{...base,max_tokens:Math.min(base?.max_tokens||l.tokens,l.tokens-l.output)}:base;
        // The browser can request this one recovery mode, never replace the server preset.
        const retry=input.lowEffortRetry===true&&(session.runtime.task==='data'||session.runtime.target==='site')&&session.tuning?.hints&&
          session.model.provider==='openrouter'&&!sampling?.reasoning;
        const reply=await session.model.chat(child?child.messages:input.messages,child?[]:input.tools,AbortSignal.any([l.controller.signal,l.interrupt.signal]),
          child?{...sampling,max_tokens:Math.min(sampling?.max_tokens||2048,child.limit)}:retry?{...sampling,reasoning:{effort:'low'}}:sampling);
        const used=reply?.usage?.completion_tokens;
        if(Number.isFinite(used)&&used>=0)l.output+=used;
        else if(l.tokens){l.unknown=true;l.stop='Missing token usage.'}
        if(l.tokens&&l.output>=l.tokens)l.stop='Output token limit reached.';
        if(session.model.provider==='openrouter'){
          const cost=reply?.usage?.cost;
          if(!Number.isFinite(cost)||cost<0){
            l.unknown=true;
            if(l.settings.cost||child)l.stop='OpenRouter did not report cost. Further requests stopped.';
          }
          else if((l.spent+=cost)>=(l.settings.cost||Infinity))l.stop='OpenRouter task spend limit reached ($'+l.spent.toFixed(5)+').';
        }
        if(child)return {model:session.model.id,usage:reply.usage,ms:Date.now()-started,status:reply.finish||'unknown',
          answer:input.consult.role==='advisor'?String(reply.message?.content||'').slice(0,10000):
            require('./consult').classify(String(reply.message?.content||'').slice(0,10000),input.consult.context||{}),budgetStop:l.stop};
        return l.stop?{...reply,budgetStop:l.stop}:reply;
      }finally{
        if(l.interrupt.signal.aborted&&session.model.provider==='openrouter')l.unknown=true;
        if(l.interrupt.signal.aborted&&(l.settings.cost||child)&&session.model.provider==='openrouter')l.stop='Interrupted request cost unknown. Further requests stopped.';
        l.busy=false;done();
      }
    }
    try{
      const {project}=session.tools,r=session.runtime;
      if(l.hash!==digest(project.snapshot())||l.token!==session.diskToken?.())throw Error('Project changed during this turn');
      const files=Applets.create(r.task,r.target,input.files,r.spec).project.snapshot();
      const before=session.revisions.capture('Before browser turn');
      project.replace(files);
      if(session.revisions.capture('Browser turn').hash!==before.hash)session.undoId=before.id;
      const threads=session.threads||session.temporary;
      const combined=l.events.concat(input.events);
      if(l.tokens&&l.output>=l.tokens){
        const end=combined.findLast(e=>e.kind==='stop');
        if(end?.reason==='spend_limit')end.reason='token_limit';
      }
      for(const event of combined)threads.append(event);
      threads.current.offer=continuation.capture(session,l,combined,input.progress);
      if(!l.check)session.history=messages(input.history);
      threads.current.artifact={schemaVersion:2,...r,files,at:Date.now(),model:session.model.id,
        origin:'Final session files',execution:'Browser',event:threads.current.events.at(-1)?.seq};
      session.persist?.();
      if(session.saveError)throw Error(session.saveError);
      return {};
    }finally{release()}
  }
  return {start,handle};
}
module.exports={turns};
