'use strict';
const {randomUUID}=require('node:crypto');
const {digest}=require('./revisions');
const reasons=new Set(['deadline','turn_budget','tool_budget','spend_limit','token_limit']);
function current(session){
  const offer=(session.threads||session.temporary)?.current?.offer;
  if(!offer||!session.tools.project)return;
  const stale=offer.hash!==digest(session.tools.project.snapshot())||offer.model!==session.model.id||
    offer.provider!==(session.model.provider||'local')||offer.strategy!==session.strategy;
  return {...offer,stale};
}
function extend(session,input){
  const offer=current(session);
  if(!offer||offer.id!==input.id||offer.stale||offer.unknown)throw Error('Check the current revision, model and billing before continuing.');
  const {minutes,turns,cost,tokens}=input;
  if(!Number.isInteger(minutes)||minutes<1||minutes>120||!Number.isInteger(turns)||turns<1||turns>100)
    throw Error('Choose 1–120 minutes and 1–100 requests.');
  if(tokens!=null&&(!Number.isInteger(tokens)||tokens<64||tokens>1000000))throw Error('Choose 64–1,000,000 output tokens.');
  if(offer.provider==='openrouter'&&(!Number.isFinite(cost)||cost<.001||cost>100))throw Error('Choose a positive additional spend threshold up to $100.');
  return {offer,settings:{...session.options?.browser,minutes,turns,cost:offer.provider==='openrouter'?cost:undefined},
    tokens,task:offer.goal};
}
function capture(session,lease,events,progress){
  const reason=events.findLast(e=>e.kind==='stop')?.reason;
  if(!reasons.has(reason)||lease.check)return;
  const prev=lease.prior,goal=prev?.goal||events.find(e=>e.kind==='task')?.text;
  if(typeof goal!=='string'||!goal.trim())return;
  const evidence=String(progress?.text||events.findLast(e=>e.kind==='check')?.text||'No completed public checks.').slice(0,900);
  return {id:randomUUID(),reason,goal,evidence,model:session.model.id,provider:session.model.provider||'local',strategy:session.strategy,
    hash:digest(session.tools.project.snapshot()),previous:prev?.id,unknown:!!lease.unknown,
    cost:(prev?.cost||0)+lease.spent,outputs:(prev?.outputs||0)+(lease.output||0),calls:(prev?.calls||0)+lease.callCount,
    elapsed:(prev?.elapsed||0)+Date.now()-lease.started};
}
module.exports={current,capture,extend};
