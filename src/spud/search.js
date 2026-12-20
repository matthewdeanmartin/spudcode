'use strict';
// Two discovery tasks per candidate. Only the baseline and the best challenger
// advance to the other two tasks. Holdout data never enters the density model.
const {validate}=require('./tuning');
const training=['kiosk','password'],holdout=['reader','dating'];
const axes={editingMode:['tools','whole-files'],shell:['auto','tools'],adaptive:[true,false],
  every:[1,3,0],hints:[true,false],temperature:[null,0,0.2,0.4,0.6],top_p:[null,0.85,0.9,0.95]};
function grid(tools=true){
  let cells=[{}];
  for(const [k,values] of Object.entries(axes))
    cells=cells.flatMap(c=>values.map(v=>({...c,[k]:v})));
  return cells.filter(c=>c.editingMode==='tools'?tools:c.shell==='auto'&&c.adaptive&&c.every===3&&c.hints);
}
function profile(c,i){
  const {temperature,top_p,...h}=c;
  return validate({...h,name:'Candidate '+(i+1),scope:'harness',includeSampling:true,repair:true,teach:false,sampling:{temperature,top_p}});
}
function utility(rows,goal){
  const total=k=>rows.reduce((s,r)=>s+r[k],0);
  const penalty=goal==='quality'?0:goal==='fast'?3:1;
  return total('score')-penalty*total('seconds')/180;
}
function rank(job,phase){
  const tasks=job.panel?.[phase]||(phase==='search'?training:holdout);
  return job.cells.flatMap((cell,i)=>{
    const rows=job.rows.filter(r=>r.i===i&&tasks.includes(r.app)&&r.valid);
    return rows.length===tasks.length?[{i,cell,value:utility(rows,job.goal),points:rows.reduce((n,r)=>n+r.score,0)}]:[];
  }).sort((a,b)=>b.value-a.value||a.i-b.i);
}
// Categorical TPE with a uniform prior. Enumerate the small discrete domain
// exactly instead of Monte Carlo sampling the acquisition function.
function suggest(job){
  const remaining=(job.domain||grid(job.tools)).filter(c=>!job.cells.some(old=>Object.keys(axes).every(k=>old[k]===c[k])));
  const obs=rank(job,'search');
  const cut=Math.max(1,Math.ceil(obs.length/3));
  const good=obs.slice(0,cut),rest=obs.slice(cut);
  function likelihood(c,subset){
    let log=0;
    for(const [k,values] of Object.entries(axes)){
      if(c.editingMode==='whole-files'&&!['editingMode','temperature','top_p'].includes(k))continue;
      const applicable=['editingMode','temperature','top_p'].includes(k)?subset:subset.filter(x=>x.cell.editingMode==='tools');
      const n=applicable.filter(x=>x.cell[k]===c[k]).length;
      log+=Math.log((1+n)/(values.length+applicable.length));
    }
    return log;
  }
  function acquisition(c){return likelihood(c,good)-likelihood(c,rest)}
  return remaining.sort((a,b)=>acquisition(b)-acquisition(a))[0];
}
function next(job){
  for(let i=0;i<job.count;i++){
    if(!job.cells[i])job.cells.push(suggest(job));
    for(const app of training)if(!job.rows.some(r=>r.i===i&&r.app===app))return {i,app,phase:'search'};
  }
  const challenger=rank(job,'search').find(x=>x.i!==0);
  if(!challenger||!rank(job,'search').some(x=>x.i===0))return;
  for(const app of holdout)for(const i of [0,challenger.i])
    if(!job.rows.some(r=>r.i===i&&r.app===app))return {i,app,phase:'validation'};
}
function seeds(tools){
  const base=grid(tools)[0];
  return [base,{...base,editingMode:'whole-files',temperature:tools?null:0.2},
    {...base,...(tools?{shell:'tools',every:1}:{}),temperature:0},
    {...base,...(tools?{adaptive:false,every:0}:{}),temperature:0.6,top_p:0.9}];
}
function authorize({minutes,usd,approved,goal,count},cloud){
  if(approved!==true||!Number.isInteger(minutes)||minutes<1||minutes>1440||
    !Number.isFinite(usd)||(cloud?usd<=0||usd>100:usd!==0)||
    !['quality','balanced','fast'].includes(goal)||![5,10,20].includes(count))
    throw Error('Approve a time and spending budget for this model.');
}
// Reserve a full advertised context at the allowed rates before every call.
// Do not assume that a cancellation or a missing usage report costs zero.
function pricing(model,requested=16384){
  const p=model?.pricing,ctx=model?.context_length;
  const rates=['prompt','completion'].map(k=>Number(p?.[k]));
  if(!Number.isSafeInteger(ctx)||ctx<=0||rates.some(x=>!Number.isFinite(x)||x<0)||
    ['prompt','completion'].some(k=>p[k]==null||p[k]==='')||
    ['request','internal_reasoning','input_cache_write'].some(k=>Number(p[k]||0)>0))
    throw Error('Cannot bound text pricing for this model. Use quick setup.');
  // Shift the decimal before conversion. Multiplication rounds some prices
  // below the advertised endpoint floor (e.g. 0.000000042 becomes < 0.042).
  function perMillion(rate){
    const [digits,power='0']=String(rate).split('e');
    return Number(digits+'e'+(Number(power)+6));
  }
  const max_tokens=Math.min(ctx,requested,model.top_provider?.max_completion_tokens??requested);
  if(!Number.isSafeInteger(max_tokens)||max_tokens<1)throw Error('Unknown output limit.');
  return {reserve:Math.ceil((ctx*rates[0]+max_tokens*rates[1])*1e9)/1e9,
    limits:{max_tokens,provider:{allow_fallbacks:false,require_parameters:true,
      max_price:{prompt:perMillion(rates[0]),completion:perMillion(rates[1]),request:0}}}};
}
function guard(client,job,price,signal,save){
  const chat=client.chat.bind(client);
  client.chat=async(messages,tools,abort,sampling)=>{
    signal.throwIfAborted();
    if(job.block)throw Error(job.block);
    if(Date.now()>=job.until){job.block='Time budget reached.';throw Error(job.block)}
    const args=[messages,tools,AbortSignal.any([signal,abort]),sampling];
    if(!price)return chat(...args);
    if(job.spent+price.reserve>job.limit){
      job.block='Insufficient budget for another full response.';
      throw Error(job.block);
    }
    job.reserved=price.reserve;
    save();
    let result;
    try{result=await chat(...args)}
    finally{
      const cost=result?.usage?.cost;
      const known=Number.isFinite(cost)&&cost>=0;
      job.spent+=known?cost:job.reserved;
      if(!known||cost>job.reserved+1e-8)job.block='Price or usage could not be verified. Review charges before resuming.';
      job.reserved=0;
      save();
    }
    if(job.block)throw Error(job.block);
    return result;
  };
  return client;
}
module.exports={profile,rank,next,seeds,authorize,pricing,guard,grid,suggest};

