'use strict';
// Pure trace reduction shared by the desktop, offline demo and CLI.
// No prompts, filenames, arguments or model-generated text leave this function.
function makeMilestones(){
  const labels={reply:'Reply',code:'Code in chat',call:'Valid call',read:'Read file',edit:'Source edit',examples:'Public examples',inspection:'UI checked',syntax:'Syntax',test:'Test passed',testRepair:'Test syntax fix',repair:'Source repair',green:'Tests green'};
  const isTest=path=>/(^|\/)(tests?|spec)\/|(^|\/)test_|[._](test|spec)\./i.test(path);
  const isSource=path=>!isTest(path)&&/\.(?:py|[cm]?js|html|css|wat|rb|sh|ps1|sql)$/i.test(path);
  function measure(r){
    const events=r.events||[],first={},failures=new Map();
    const start=events[0]?.at;
    let edit=0,testsChanged=0,execution,successfulCalls=0,failedCalls=0;
    const hit=(key,e,index)=>{
      if(!first[key])first[key]={seq:e.seq??index+1,ms:Number.isFinite(e.at-start)?Math.max(0,e.at-start):null};
    };
    function gate(name,ok,e,i){
      if(!ok){failures.set(name,{edit,testsChanged});return}
      const previous=failures.get(name);
      if(previous&&edit>previous.edit)hit('repair',e,i);
      else if(previous&&name==='syntax'&&testsChanged>previous.testsChanged)hit('testRepair',e,i);
      failures.delete(name);
      if(edit&&name==='syntax')hit('syntax',e,i);
      if(edit&&name==='tests'&&testsChanged){
        hit('test',e,i);
        hit('green',e,i);
      }
    }
    let pendingChange,request,verification,lastEdit,answer=false,stop,afterTools=0,turns=0,input=0,output=0,drops=null;
    const point=(e,i)=>({seq:e.seq??i+1,ms:Number.isFinite(e.at-start)?Math.max(0,e.at-start):null,turn:e.turn});
    events.forEach((e,i)=>{
      if(e.kind==='answer'&&e.text?.trim())answer=true;
      if(e.kind==='stop')stop=e;
      if(e.tests?.total!=null)drops??=0;
      if(e.kind==='test_count_drop')drops=(drops??0)+1;
      if(e.kind==='change'||e.kind==='edit'||e.kind==='restore'||e.kind==='tool'&&e.changed&&!pendingChange)
        lastEdit=point(e,i);
      if(!verification&&e.kind==='check'&&e.ok&&!e.independent&&
        !['smoke','layout','syntax','examples','probe','stability'].includes(e.gate))
        verification={...point(e,i),index:i};
      if(verification){
        // A check triggered by a tool can precede its result in the trace.
        if(e.kind==='tool'&&(request?request.index>verification.index:e.id==null||e.id!==events[verification.index].id))afterTools++;
        if(e.kind==='usage'){
          turns++;
          input=Number.isFinite(e.input)&&input!=null?input+e.input:null;
          output=Number.isFinite(e.output)&&output!=null?output+e.output:null;
        }
        if(e.kind==='response'&&e.failed)input=output=null;
      }
      if(e.kind==='request')request={event:e,index:i};
      if(e.kind==='response'&&!e.failed&&(e.message?.tool_calls?.length||String(e.message?.content||'').trim())){
        hit('reply',e,i);
        if(/(?:^|\n)\s*\x60{3}[^\n]*\n[^\x60]*\S/.test(e.message.content||''))hit('code',e,i);
      }
      if(e.kind==='change'){
        pendingChange=e.id;
        const paths=Array.isArray(e.files)?e.files.filter(f=>f?.to!==0).map(f=>f?.path):[e.target];
        if(paths.some(isTest))testsChanged++;
        if(paths.some(isSource)){edit++;hit('edit',e,i)}
      }
      if(e.kind==='tool'){
        if(e.ok){
          successfulCalls++;
          if(request&&request.event.id===e.id&&request.event.name===e.name)hit('call',request.event,request.index);
          else hit('call',e,i);
          if(r.mode==='applet'&&e.name==='run_tests')hit('examples',e,i);
          if(r.mode==='applet'&&e.name==='inspect_ui')hit('inspection',e,i);
          if(e.name==='read_file')hit('read',e,i);
          if(e.changed&&(!pendingChange||pendingChange!==e.id)){
            if(isTest(e.target))testsChanged++;
            if(isSource(e.target)){edit++;hit('edit',e,i)}
          }
        }else failedCalls++;
        pendingChange=undefined;request=undefined;
      }
      if(e.kind==='execution')execution=typeof e.input?.command==='string'?e.input.command:'';
      if(e.kind==='result'&&execution){
        const out=e.output||{},ok=out.status===0&&!out.error;
        // Only recognize the template build and test commands, never a prose claim.
        if(/^python3 -m compileall\b|^grep -q .*&& for f in src\/.*node --check|^for f in src\/.*node --check/.test(execution)){
          gate('syntax',ok,e,i);
        }
        if(edit&&testsChanged&&/^(?:python3 -B -m pytest |node --test )/.test(execution)&&
          /(?:\b[1-9]\d* passed\b|^# pass [1-9]\d*)/m.test(out.stdout||''))hit('test',e,i);
        execution=null;
      }
      if(e.kind==='check'&&typeof e.ok==='boolean'&&['tests','syntax'].includes(e.gate))gate(e.gate,e.ok,e,i);
    });
    const score=Number.isInteger(r.score)?r.score:null;
    const reason=stop?.reason??r.stopReason;
    const end=Number.isFinite(stop?.at-start)?stop.at-start:r.elapsedMs;
    const finish={lastEdit,reason,drops,answered:answer||reason==='answered'?true:stop?false:null,
      perfectAtLimit:score===9&&['deadline','token_limit','turn_budget','tool_budget','truncated'].includes(reason)};
    if(verification){
      const {seq,ms,turn}=verification;
      finish.verified={seq,ms,turn};
      finish.after={tools:afterTools,turns,input,output,ms:ms!=null&&Number.isFinite(end)?Math.max(0,end-ms):null};
    }
    const cost=r.cost??(r.trace?.some(c=>Number.isFinite(c.cost))?r.trace.reduce((s,c)=>s+(Number.isFinite(c.cost)?c.cost:0),0):null);
    return {first,finish,successfulCalls,failedCalls,score,cost,elapsedMs:r.elapsedMs??null,
      complete:score===9,providerError:!!r.providerError||events.some(e=>e.kind==='response'&&e.failed),
      coverage:r.status==='recorded'?'replay':events.some(e=>e.kind==='response')?'detailed':'partial'};
  }
  function totals(items){
    const sum=key=>items.reduce((n,r)=>n+r[key],0);
    const completed=items.filter(r=>r.complete).length;
    return {attempts:items.length,completed,points:sum('score'),
      perHour:items.every(r=>r.elapsedMs>=0&&r.elapsedMs!=null)&&sum('elapsedMs')>0?completed*3600000/sum('elapsedMs'):null,
      perDollar:items.every(r=>Number.isFinite(r.cost))&&sum('cost')>0?completed/sum('cost'):null,
      reached:Object.fromEntries(Object.keys(labels).map(k=>[k,items.filter(r=>r.first[k]).length]))};
  }
  return {measure,totals,labels,factory:makeMilestones};
}
const milestones=makeMilestones();
if(typeof module!=='undefined')module.exports=milestones;
