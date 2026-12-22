'use strict';
// Explicitly project historical results. Never package a prompt, trace or project.
function costOf(trace){
  const costs=trace?.map(call=>call.cost).filter(Number.isFinite);
  return costs?.length?costs.reduce((a,b)=>a+b,0):undefined;
}
function published(runs){
  const earlier=require('../../bench/results/spud-s6.json').map(r=>({
    ...r,app:'dating',mode:'baseline',cost:costOf(r.trace)
  }));
  const tags={guided:'S9',Greeting:'S22 control',Neutral:'S22',Skills:'S23',TDD:'S27',Adaptive:'S42'};
  const order=['baseline',...Object.keys(tags)];
  return [...earlier,...runs].map(({study,finding,originalScore,tag,rubric,id,app,mode,model,score,elapsedMs,toolCalls,cost,stopReason,providerError,graniteMs,build,skipped,checkNames,passed})=>({
    id,app,study,finding,originalScore,rubric:rubric||'v1',model,score,elapsedMs,toolCalls,cost,stopReason,providerError,graniteMs,build,skipped,checkNames,passed,
    stage:mode==='baseline'?'Agent':mode==='guided'?'Guided':mode,
    revision:study?tag.slice(5).toUpperCase():mode==='baseline'?(app==='dating'?'S6':'S7'):tags[mode],
    order:study?(mode==='Before'?0:1):order.indexOf(mode),source:study||'Published',provider:'openrouter'
  }));
}
function metadata(){
  return {tuning:require('./guidance').settings(),revision:require('./public').about().hash,adaptive:process.env.SPUD_BATCH_MODE!=='all',teaching:process.env.SPUD_TEACH==='1'};
}
// Evidence refers to what was retained, independent of the score.
function evidence(r){
  if(!r.events?.length)return r.evidence;
  const inputs=r.events.filter(e=>e.kind==='input');
  const replies=r.events.filter(e=>e.kind==='response');
  const code=Object.keys(r.files||{}).length||r.details?.source;
  if(inputs.length&&inputs.length===replies.length&&inputs.every(e=>Array.isArray(e.messages))&&
    replies.every(e=>e.message||e.failed)&&r.events.every(e=>e.kind!=='request'||e.args!==undefined))return 'full';
  return code?'code':'partial';
}
const {account,interrupted}=require('../../bench/provider');
function outcome(r){
  if(r.noResponse)return 'Empty replies only';
  if(r.providerError)return 'Provider or request error';
  if(r.score!==0)return r.outcome;
  const reason={truncated:'Truncated reply',invalid_format:'Invalid file format',empty:'Empty final reply',
    deadline:'Time limit',token_limit:'Token limit',turn_budget:'Turn limit',tool_budget:'Tool limit',stalled:'Repeated failure',
    failed_check:'Checks failed',error:'Execution error'}[r.stopReason];
  if(reason)return reason;
  if(r.outcome)return r.outcome;
  const events=r.events||[];
  if(events.some(e=>e.kind==='change'||e.kind==='tool'&&e.changed))return 'Saved work failed grading';
  if(events.some(e=>e.kind==='tool'&&e.validation))return 'Invalid tool arguments';
  if(events.some(e=>e.kind==='answer'&&/```/.test(e.text)))return 'Code in answer, no save';
  if(r.stopReason==='answered')return 'Answer without saved work';
  return 'No checks passed';
}
function matchingSave(r){
  if(r.score!==(r.total||r.details?.checks?.length||9)||!r.files||!r.events?.length)return null;
  const hash=require('./revisions').version(r.files);
  const event=r.events.find(e=>['change','edit','restore'].includes(e.kind)&&e.after===hash);
  const ms=event?.at-r.events[0].at;
  return Number.isFinite(ms)&&ms>=0&&ms<=r.elapsedMs?{seq:event.seq,ms,after:r.elapsedMs-ms}:null;
}
function summary(r){
  r=account(r);
  const {id,model,app,mode,started,status,score,stopReason,elapsedMs,toolCalls,seconds,tokenLimit,outputTokens,provider,revision,adaptive,teaching}=r;
  return {id,model,app,batch:r.batch,benchName:r.benchName,total:r.total||r.details?.checks?.length,workflow:r.workflow,hasArtifact:r.hasArtifact??!!require('../../ui/artifact').benchmark(r),campaign:r.campaign,milestones:r.events?.length&&!['hunt','shell'].includes(r.mode)?{...require('../../ui/milestones').measure(r),matchingSave:matchingSave(r)}:r.milestones,originalScore:r.originalScore,hunt:r.hunt??require('./hunt-metrics').evidence(r),shell:r.editingMode==='whole-files'?'whole-files':r.shell,wallMs:r.wallMs,evidence:evidence(r),tuning:r.tuning,rubric:r.rubric||'v1',mode,started,status,score,stopReason,elapsedMs,toolCalls,seconds,tokenLimit,outputTokens,provider,revision,adaptive,teaching,
    target:r.target,diagnostics:r.diagnostics,providerError:r.providerError,partialScore:r.partialScore,noResponse:r.noResponse,
    outcome:outcome(r),editingMode:r.editingMode,hosts:r.hosts||[...new Set((r.trace||[]).map(t=>t.provider).filter(Boolean))].join(', '),
    cost:r.cost??costOf(r.trace),graniteMs:r.graniteMs??r.events?.at(-1)?.granite?.ms};
}
function dispatchFailed(r){
  return !!r.noResponse||!!interrupted(r)||r.stopReason==='error'&&(r.mode==='hunt'||r.mode==='shell'&&r.toolCalls===0&&r.score==null);
}
function personal(rows){
  return rows.filter(r=>r.status==='finished'&&!dispatchFailed(r)).map(r=>{
    const {app,model,score,elapsedMs,toolCalls,cost,stopReason,provider,revision,adaptive,teaching,seconds,tokenLimit,outputTokens,mode,started,graniteMs}=r;
    return {id:r.id,app,total:r.total,benchName:r.benchName,workflow:r.workflow,hasArtifact:r.hasArtifact,campaign:r.campaign,originalScore:r.originalScore,hunt:r.hunt,shell:r.shell,wallMs:r.wallMs,evidence:r.evidence,tuning:r.tuning,rubric:r.rubric||'v1',model,score,elapsedMs,toolCalls,cost,stopReason,provider:provider||'unknown',source:'My runs',
      target:r.target,outcome:r.outcome,editingMode:r.editingMode,hosts:r.hosts,revision:revision||'unknown',adaptive,teaching,seconds,tokenLimit,outputTokens,stage:mode,order:started,graniteMs};
  });
}
module.exports={costOf,dispatchFailed,published,personal,metadata,summary};
