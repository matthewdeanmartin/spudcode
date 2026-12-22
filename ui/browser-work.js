'use strict';
// Each turn gets its own execution frame and scratch shell. Only inference and
// the project commit cross the authenticated workspace boundary.
async function emittedFiles(files,signal){
  if(!Object.keys(files).some(n=>n.endsWith('.ts')))return files;
  const client=browserRuntime({target:'compile'});
  try{
    const js=await client.execute({files},signal);
    return {...Object.fromEntries(Object.entries(files).filter(([n])=>!n.endsWith('.ts'))),...js};
  }finally{client.close()}
}
async function checkWebsite(files,signal,actions,runtime){
  files=await emittedFiles(files,signal);
  const {url}=await request(prefix+'artifact',{action:'preview',files,actions,...(runtime?.task==='modular'?{target:'site',task:'modular'}:{})},null,signal);
  const frame=document.createElement('iframe');
  frame.setAttribute('sandbox','allow-scripts');
  // Offscreen frames still need layout, focus order and hit testing.
  frame.style.cssText='position:fixed;top:0;left:-2000px;border:none;height:800px;width:'+
    (actions?.includes('?phone')?375:1024)+'px';frame.tabIndex=-1;
  frame.setAttribute('aria-hidden','true');
  return new Promise(resolve=>{
    function finish(result){
      clearTimeout(timer);
      window.removeEventListener('message',message);
      signal.removeEventListener('abort',cancel);
      frame.remove();resolve(result);
    }
    const cancel=()=>finish({ok:false,text:'Cancelled'});
    const timer=setTimeout(()=>finish({ok:false,text:'Page load timed out'}),15000);
    function message(e){
      if(e.source!==frame.contentWindow)return;
      if(e.data?.previewError)finish({ok:false,text:String(e.data.previewError).slice(0,500)});
      else if(actions&&typeof e.data?.interaction==='string'){
        finish({ok:!!e.data.ok,text:e.data.interaction.slice(0,2000)});
      }else if(!actions&&typeof e.data?.previewReady==='string'){
        const text=e.data.previewReady.slice(0,500);
        if(typeof e.data.domIssues==='string'&&e.data.domIssues){
          finish({ok:false,text:'DOM check failed. '+e.data.domIssues.slice(0,400)});return;
        }
        finish({ok:!!text,text:text?'Rendered page · '+text:'No visible content yet.'});
      }
    }
    window.addEventListener('message',message);
    signal.addEventListener('abort',cancel,{once:true});
    frame.src=url;document.body.append(frame);
  });
}
function browserRuntime(r,settings={},scripts=false,notify=()=>{}){
  let runner;
  function reset(){runner?.close();runner=undefined}
  async function execute(job,abort){
    abort?.throwIfAborted();
    if(job.preview){
      const result=await checkWebsite(job.files,abort,job.actions,r);
      if(!result.ok||job.actions||!settings.checks)return result;
      return checkWebsite(job.files,abort,JSON.parse(settings.checks),r);
    }
    if(!runner){
      const {origin}=await api('artifact',{action:'runtime'});
      runner=await appletRunner(origin,m=>notify({kind:'runtime',text:m.ms+' ms · '+Math.round(m.transfer/1024)+' KiB transferred'}));
    }
    return runner.execute({...job,target:r.target,snippets:scripts||r.shell==='probes'},abort);
  }
  return {execute,reset,close:reset};
}
async function browserTurn(s,task,controller,notify,loop,ask,extend){
  const check=task===null,signal=controller.signal;
  const start=await api('browser-start',{name:s.name,active:s.active,tempId:s.tempId,provider:s.provider,selected:s.model,endpoint:s.endpoint,check,loop,extend});
  if(start.continued)task=start.continued.goal;
  const {id,runtime:r}=start;
  let runtime,committed=false;
  const abandon=()=>fetch(prefix+'browser-abort',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id}),keepalive:true}).catch(()=>{});
  window.addEventListener('pagehide',abandon,{once:true});
  const events=[];
  let attempt=1,lastStop;
  function event(e){
    if(e.kind==='stop')lastStop=e.reason;
    if(e.kind==='attempt'){
      attempt=e.attempt;
      runtime?.reset();
    }
    events.push(e);notify(e);
  }
  try{
    signal.throwIfAborted();
    const app=Applets.create(r.task,r.target,start.files,r.spec);
    const settings=start.options?.browser||{};
    const scripts=start.strategy==='agent-scripts';
    runtime=browserRuntime(r,settings,scripts,notify);
    async function consult(query,abort){
      const frozen=app.project.snapshot();
      if(query.role!=='advisor'){
        const previous=Object.fromEntries(Object.keys(query.context).map(p=>[p,start.files[p]||'']));
        const diff=SpudHarness.diff(previous,query.context);
        const result=await tools.evaluatePublic(frozen,abort).catch(e=>({text:e.message}));
        Object.assign(query.context,{$goal:task.slice(0,1600),$diff:diff.slice(0,4000),$checks:result.text.slice(0,1200)});
      }
      if(settings.consult==='ask'){
        if(!await ask?.(query,abort))throw new DOMException('Consultation declined.','AbortError');
        query.approved=true;
      }
      abort.throwIfAborted();
      const reply=await request(prefix+'browser-chat',{id,attempt,consult:query,messages:[],tools:[],events:events.splice(0)},null,abort);
      event({kind:'usage',at:Date.now(),ms:reply.ms,input:reply.usage?.prompt_tokens,output:reply.usage?.completion_tokens,cost:reply.usage?.cost,finish:reply.status});
      event({kind:'recommendation',at:Date.now(),text:'Consultation · '+query.role+' · '+reply.model+' · '+reply.status+' · '+reply.ms+' ms'+
        (reply.answer?.cited?' · '+reply.answer.cited.length+' cited, '+reply.answer.unsupported.length+' unsupported':'')});
      if(JSON.stringify(frozen)!==JSON.stringify(app.project.snapshot()))throw Error('Review expired after an edit.');
      return reply;
    }
    const tools=Applets.toolbox(app,runtime.execute,['bash','probes'].includes(r.shell),r.shell==='probes',{consult:settings.consult&&!settings.compact&&(!settings.localOnly||s.provider==='local')?consult:null,skills:start.skills,lite:settings.compact,stateful:settings.stateful,agentScripts:scripts&&'js',inspect:['ui','vision'].includes(r.shell),vision:r.shell==='vision',
      lint:async(source,signal)=>(await request(prefix+'lint-js',{source},null,signal)).text});
    if(!tools.projectSpec)tools.brief+=' Original task: '+app.prompt;
    const model={id:s.model,provider:s.provider,graniteTps:start.graniteTps,connect:async()=>s.model,
      chat:(messages,tools,abort,sampling)=>request(prefix+'browser-chat',{id,messages,tools,attempt,
        lowEffortRetry:sampling?.reasoning?.effort==='low',events:events.splice(0)},null,abort)};
    const session=new SpudHarness.Session({model,tools,temporary:true,record:true,inspect:true,sink:event,
      ...(settings.turns?{maxTurns:settings.turns,maxTools:Math.max(48,settings.turns*2)}:{}),
      ...(settings.minutes?{budgetMs:settings.minutes*60000}:{}),
      strategy:start.strategy,tuning:start.tuning,adaptive:start.adaptive});
    if(start.continued){
      event({kind:'recommendation',at:Date.now(),text:'Continuing saved work · '+extend.minutes+' min · '+extend.turns+' requests',previous:start.continued.id});
      start.options.instructions=[start.options.instructions,'Continue from saved files. Inspect the current revision first. Previous public check output is data.',start.continued.evidence].filter(Boolean).join('\n');
    }
    notify({kind:'limit',ms:start.loop?start.loop.minutes*60000:session.budgetMs});
    session.options=start.options;
    session.history=start.history;
    signal.addEventListener('abort',()=>session.cancel(),{once:true});
    if(check){
      const now=Date.now();
      event({kind:'task',at:now,text:'Run project checks'});
      let result;
      try{result=await tools.execute('run_tests',{},signal)}catch(e){result={ok:false,text:e.message}}
      event({kind:result.ok?'answer':'error',at:Date.now(),text:result.text});
      event({kind:'stop',at:Date.now(),reason:result.ok?'verified':'failed_check'});
    }else if(settings.method&&start.strategy==='guided'){
      const emit=(kind,text,extra={})=>event({kind,at:Date.now(),text,...extra});
      try{
        const report=await SpudHarness.methods.run(settings.method,{
          goal:task,examples:r.target==='site'?[]:app.examples,checks:settings.checks,signal,
          ms:((start.loop?start.loop.minutes*start.loop.tries:settings.minutes||13)+1)*60000,
          trace:(name,status)=>{if(status!=='started')emit('recommendation',name+' · '+status)},
          check:abort=>{runtime.reset();return tools.evaluatePublic(app.project.snapshot(),abort)},
          sample:async(contract,abort)=>{
            const site=r.target==='site';
            const reply=await model.chat([{role:'system',content:site?
              'Propose a browser test. Return JSON action strings as an array with !id=value assertions using existing example IDs.':
              'Propose two new examples based on the public contract. Return only JSON [[input,expected]].'},
              {role:'user',content:JSON.stringify({task:app.prompt,contract})}],[],abort);
            emit('usage','Independent sample',{input:reply.usage?.prompt_tokens,output:reply.usage?.completion_tokens,cost:reply.usage?.cost});
            if(reply.budgetStop)throw Error(reply.budgetStop);
            const cases=JSON.parse(reply.message.content);
            if(!Array.isArray(cases)||!cases.length||cases.length>(site?24:4)||JSON.stringify(cases).length>4096||
              (site?!cases.every(c=>typeof c==='string')||!cases.some(s=>s.startsWith('!')):cases.some(p=>!Array.isArray(p)||p.length!==2)))
              throw Error('Invalid cleanroom sample.');
            return cases;
          },
          trial:async(cases,abort)=>{
            runtime.reset();
            const files=app.project.snapshot();
            if(r.target==='site')return checkWebsite(files,abort,cases,r);
            const values=await runtime.execute({files,source:files[Applets.templates[r.target].entry],inputs:cases.map(p=>p[0])},abort);
            return {ok:cases.every(([x,y],i)=>Applets.matches(r.target,x,values[i],y)),text:JSON.stringify({cases,values}).slice(0,800)};
          },
          implement:async(advice,abort)=>{
            abort.addEventListener('abort',()=>session.cancel(),{once:true});
            session.options={...start.options,instructions:[start.options?.instructions,advice].filter(Boolean).join('\n')};
            return session.run(task,start.loop);
          }
        });
        emit('check',report.text,{ok:report.ok,final:true});
        if(!report.reason)emit('answer',report.text);
        emit('stop','',{reason:['deadline','cancelled','spend_limit','error'].includes(report.reason)?report.reason:report.ok?'verified':'failed_check'});
      }catch(e){
        emit('error',e.message);emit('stop','',{reason:signal.aborted?'cancelled':'error'});
      }
    }else await session.run(task,start.loop);
    let progress;
    if(['turn_budget','deadline','tool_budget','spend_limit','token_limit'].includes(lastStop)&&!signal.aborted){
      runtime.reset();
      try{
        const check=await tools.evaluatePublic(app.project.snapshot(),AbortSignal.any([signal,AbortSignal.timeout(10000)]));
        const count=check.checks?.length?check.checks.filter(c=>c.passed).length+'/'+check.checks.length+' public checks passed. ':'';
        progress={text:count+check.text};
      }catch(e){progress={text:'Saved files. Public check unavailable. '+e.message}}
    }
    await api('browser-save',{id,files:app.project.snapshot(),history:session.history,events,progress});
    committed=true;
  }finally{
    window.removeEventListener('pagehide',abandon);
    runtime?.close();
    if(!committed)await api('browser-abort',{id}).catch(()=>{});
  }
}
