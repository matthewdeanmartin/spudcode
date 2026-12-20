'use strict';
// Paid runs require an explicit time and dollar cap. Only use public website tasks.
const fs=require('node:fs'),path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {adapter,config}=require('../../../src/spud/router');
const {pricing}=require('../../../src/spud/search');
const {metadata}=require('../../../src/spud/metrics');
const {suites,trial}=require('./run');
const {init}=require('./reason-menu');
const ids=['ministral-3b-2512','ministral-8b-2512','mistral-nemo'].map(x=>'mistralai/'+x);
const practice=['expense-split','ticket-queue','invoice-editor','leave-bank'];
const sites=['privacy','font-preview','mail-preview','ticket-routing','page-files','time-log','reorder','smart-search','stock-cart','incident-board'];
const modes=['whole-files','standard','compact'];
function select(rows,base){
  const prior=base.editingMode==='whole-files'?'whole-files':base.toolMenu||'standard';
  const ranks=modes.map(mode=>{
    const attempts=rows.filter(r=>r.mode===mode&&Number.isFinite(r.score));
    const sum=k=>attempts.reduce((n,r)=>n+r[k],0);
    return {mode,n:attempts.length,score:sum('score'),perfect:attempts.filter(r=>r.score===9).length,seconds:sum('seconds'),cost:sum('cost')};
  }).filter(r=>r.n===practice.length).sort((a,b)=>b.score-a.score||b.perfect-a.perfect||a.cost-b.cost||a.seconds-b.seconds);
  const old=ranks.find(r=>r.mode===prior),best=ranks[0];
  // Require a meaningful advantage before overturning the earlier validated preset.
  return {mode:!best||old&&best.score-old.score<2&&best.perfect<=old.perfect?prior:best.mode,ranks};
}
async function run(phase,file,usd,minutes){
  const {key,disabled}=config();
  if(!key||disabled||!['calibrate','compare','retry','forks','route'].includes(phase))throw Error('Check credentials and phase.');
  const start=phase==='calibrate',retry=phase==='retry',fresh=start||phase==='forks'||phase==='route';
  if(fresh&&(!(usd>0&&Number.isFinite(usd))||!(minutes>0&&Number.isFinite(minutes))||fs.existsSync(file)))throw Error('Specify a fresh ledger, dollars and minutes.');
  const state=fresh?{route:phase==='route',forks:phase==='forks'||phase==='route',started:Date.now(),usd,minutes,spent:0,reserved:0,rows:[],profiles:{},prices:{}}:JSON.parse(fs.readFileSync(file));
  const deadline=state.started+state.minutes*60000;
  if(!Number.isFinite(state.usd)||!Number.isFinite(deadline)||Date.now()>=deadline)throw Error('Missing or expired authorization.');
  if(!fresh&&(!state.ready||state.reserved>1e-9||!!state.comparing!==retry||state.retried))throw Error('Check the previous phase and outstanding reservations.');
  const save=()=>{
    fs.writeFileSync(file+'.tmp',JSON.stringify(state));
    // Windows readers can briefly hold the previous ledger open.
    for(let i=0;;i++){
      try{fs.renameSync(file+'.tmp',file);return}
      catch(e){
        if(i===5||!['EPERM','EBUSY','EACCES'].includes(e.code))throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10<<i);
      }
    }
  };
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),Math.max(1,deadline-Date.now()));
  timer.unref();
  if(fresh){
    const {data}=await (await fetch('https://openrouter.ai/api/v1/models',{signal:ctl.signal})).json();
    for(const id of ids){
      const model=data.find(m=>m.id===id);
      const j=init(model);
      if(j.cells.some(c=>c.effort!=='default'))throw Error('Reasoning effort now available. Recheck calibration.');
      state.profiles[id]=j.base;
      state.prices[id]=pricing(model,j.base.sampling?.max_tokens);
    }
    if(state.forks){
      // Freeze the winners from the held-out Itsy calibration.
      state.selection=Object.fromEntries(ids.map((id,i)=>[id,{mode:['compact','standard','whole-files'][i]}]));
      state.ready=state.comparing=true;
    }
  }else if(retry)state.retried=true;
  else state.comparing=true;
  const root=path.resolve(__dirname,'../../../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  if(!retry){
    if(!fresh)state.calibrationDir=state.dir;
    state.dir=fs.mkdtempSync(path.join(root,state.route?'spud-applets-route-':state.forks?'spud-applets-forks-':'spud-applets-itsy-'));
  }
  const label=path.basename(state.dir).slice(-6),meta=metadata();
  console.log(label,phase);save();
  const jobs=[];
  if(start){
    for(const app of practice)for(const mode of modes)for(const id of ids)jobs.push({app,id,mode,round:'calibration'});
  }else if(retry){
    // Keep the first attempt and retry only interrupted calls, once per missing grade.
    for(const r of state.rows){
      if(r.round==='calibration'||r.score!==null)continue;
      const record=JSON.parse(fs.readFileSync(path.join(state.dir,r.file)));
      if(record.providerError||record.noResponse)jobs.push(r);
    }
  }else{
    // Rotate condition order within matched blocks to balance provider drift.
    const rounds=state.forks?'AB':'ABCD';
    for(const [i,app] of sites.entries())for(let n=0;n<rounds.length;n++)for(const [k,id] of ids.entries())
      jobs.push({app,id,mode:state.selection[id].mode,round:rounds[(i+k+n)%rounds.length]});
  }
  const browser=await require('../../applet-browser').open();
  async function worker(){
    while(jobs.length&&!ctl.signal.aborted){
      const {app,id,mode,round}=jobs.shift(),{limits,reserve}=state.prices[id];
      const profile={...state.profiles[id],id:'itsy/'+id+'/'+mode,name:'Itsy '+mode,origin:'search',editingMode:mode==='whole-files'?mode:'tools',toolMenu:mode==='compact'?'compact':'standard'};
      const client=adapter(id,key,fetch,start?limits:{...limits,seed:431+sites.indexOf(app),provider:{...limits.provider,only:[id.endsWith('nemo')?'io-net':'mistral']}}),send=client.chat.bind(client);
      client.chat=async(...args)=>{
        while(state.spent+state.reserved+reserve>state.usd&&state.reserved>1e-9)
          await delay(100,undefined,{signal:args[2]});
        if(state.spent+reserve>state.usd||Date.now()>=deadline)ctl.abort();
        ctl.signal.throwIfAborted();
        state.reserved+=reserve;
        try{save()}catch(e){state.reserved-=reserve;throw e}
        const offset=client.trace.length;
        try{return await send(...args)}
        finally{
          const cost=client.trace[offset]?.cost;
          state.reserved=Math.max(0,state.reserved-reserve);
          state.spent+=Number.isFinite(cost)&&cost>=0?cost:reserve;
          if(cost>reserve+1e-9)ctl.abort();
          save();
        }
      };
      let r;
      try{
        r=await trial(suites.sites.find(t=>t.id===app),client,browser,{signal:ctl.signal,profile,editingMode:profile.editingMode,
          assistance:state.forks?3:start?0:'ABCD'.indexOf(round),routeHelp:!!state.route,invariants:!!state.route&&round==='B',forkHelp:!!state.route||!!state.forks&&round==='B',budgetMs:180000});
      }catch(e){if(ctl.signal.aborted)return;throw e}
      const campaign=(state.route?'Public checks':state.forks?'SmallCode forks':'Itsy')+' · '+round+' · '+label;
      const raw=JSON.stringify({...meta,...r,campaign,round,...(retry?{retry:1}:{})});
      if(raw.includes(key))throw Error('Credential in output');
      const name=[round,id.split('/')[1],mode,app].join('-')+(retry?'.retry':'')+'.json';
      fs.writeFileSync(path.join(state.dir,name),raw,{flag:'wx',mode:0o600});
      const score=r.stopReason==='error'||r.noResponse||r.providerError?null:r.score;
      state.rows.push({app,id,mode,round,score,cost:r.cost,seconds:r.elapsedMs/1000,file:name});
      save();console.log(state.rows.length,round,id,mode,app,score,r.stopReason,state.spent.toFixed(5));
    }
  }
  try{
    await Promise.all(Array.from({length:6},worker));
    if(start&&!ctl.signal.aborted){
      state.selection=Object.fromEntries(ids.map(id=>[id,select(state.rows.filter(r=>r.id===id),state.profiles[id])]));
      state.ready=true;
    }
    state.finished=Date.now();save();
  }finally{ctl.abort();clearTimeout(timer);await browser.close()}
}
module.exports={select,sites,practice};
if(require.main===module)run(process.argv[2],process.argv[3],Number(process.argv[4]),Number(process.argv[5])).catch(e=>{console.error(e.message);process.exitCode=1});
