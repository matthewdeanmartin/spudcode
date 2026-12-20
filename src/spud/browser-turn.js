'use strict';
const {randomUUID}=require('node:crypto');
const {digest}=require('./revisions');
const {messages}=require('./schema');
const Applets=require('../../ui/applets');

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
    const files=session.tools.project.snapshot();
    const controller=session.active=new AbortController();
    const settings=session.options?.browser||{};
    const id=randomUUID(),timer=setTimeout(release,settings.minutes?(settings.minutes+3)*60000:16*60*1000);
    timer.unref();
    controller.signal.addEventListener('abort',release,{once:true});
    lease={id,session,settings,requests:0,spent:0,check:!!input.check,timer,controller,hash:digest(files),token:session.diskToken?.(),events:[],busy:false};
    return {id,files,runtime:session.runtime,history:messages(session.history),strategy:session.strategy,
      options:session.options,tuning:session.tuning,adaptive:session.adaptive,graniteTps:session.model.graniteTps};
  }
  async function handle(session,path,input){
    const l=lease;
    if(!l||l.id!==input.id||session!==l.session)throw Error('Browser turn expired or changed.');
    if(path==='/browser-abort'){release();return {}}
    if(l.busy)throw Error('A browser request is in progress');
    if(!Array.isArray(input.events)||input.events.some(e=>typeof e?.kind!=='string'||!Number.isFinite(e.at)))throw Error('Invalid browser events');
    if(path==='/browser-chat'){
      if(l.check||!Array.isArray(input.messages)||!Array.isArray(input.tools))throw Error('Invalid browser request');
      if(l.stop)throw Error(l.stop);
      if(l.requests>=(l.settings.turns||24))throw Error('Task turn limit reached.');
      l.requests++;
      l.busy=true;
      try{
        l.events.push(...input.events);
        const sampling=session.tuning?.sampling;
        // The browser can request this one recovery mode, never replace the server preset.
        const retry=input.lowEffortRetry===true&&(session.runtime.task==='data'||session.runtime.target==='site')&&session.tuning?.hints&&
          session.model.provider==='openrouter'&&!sampling?.reasoning;
        const reply=await session.model.chat(input.messages,input.tools,l.controller.signal,
          retry?{...sampling,reasoning:{effort:'low'}}:sampling);
        if(session.model.provider==='openrouter'&&l.settings.cost){
          const cost=reply.usage?.cost;
          if(!Number.isFinite(cost)||cost<0)l.stop='OpenRouter did not report cost. Further requests stopped.';
          else if((l.spent+=cost)>=l.settings.cost)l.stop='OpenRouter task spend limit reached ($'+l.spent.toFixed(5)+').';
        }
        return l.stop?{...reply,budgetStop:l.stop}:reply;
      }finally{l.busy=false}
    }
    try{
      const {project}=session.tools,r=session.runtime;
      if(l.hash!==digest(project.snapshot())||l.token!==session.diskToken?.())throw Error('Project changed during this turn');
      const files=Applets.create(r.task,r.target,input.files,r.spec).project.snapshot();
      const before=session.revisions.capture('Before browser turn');
      project.replace(files);
      if(session.revisions.capture('Browser turn').hash!==before.hash)session.undoId=before.id;
      const threads=session.threads||session.temporary;
      for(const event of l.events.concat(input.events))threads.append(event);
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
