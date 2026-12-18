'use strict';
// Match the recorded project fingerprint in the browser. A hidden grade only
// applies to the final snapshot. Earlier, different programs were never graded.
async function firstGradedSnapshot(run){
  if(run.score!==9||!run.files||!run.events?.length||!globalThis.crypto?.subtle)return null;
  const sorted=Object.entries(run.files).sort(([a],[b])=>a.localeCompare(b));
  const bytes=new TextEncoder().encode(JSON.stringify(sorted));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  const version=Array.from(new Uint8Array(hash,0,6),x=>x.toString(16).padStart(2,'0')).join('');
  const e=run.events.find(e=>['change','edit','restore'].includes(e.kind)&&e.after===version);
  const ms=e?.at-run.events[0].at;
  if(!Number.isFinite(ms)||ms<0||ms>run.elapsedMs)return null;
  return {seq:e.seq,ms,after:run.elapsedMs-ms};
}

const CapabilityCharts={props:['attempts','timing'],setup(props,{slots}){
  const data=Vue.shallowRef(null),failure=ref(''),matches=Vue.shallowReactive(new Map());
  const task=ref(''),bot=ref(''),miss=ref(''),relative=ref(false);
  rememberFilters({taskFilter:task,botFilter:bot,missingStep:miss,relative});
  if(!props.attempts.some(r=>r.app===task.value))task.value='';
  if(!props.attempts.some(r=>r.model===bot.value))bot.value='';
  const identity=r=>r.recording||(r.source!=='My runs'?r.id:null);
  const filtered=Vue.computed(()=>props.attempts.filter(r=>(!bot.value||r.model===bot.value)&&(!task.value||r.app===task.value)));
  const usable=Vue.computed(()=>filtered.value.filter(r=>data.value?.has(identity(r))));
  const targets=Vue.computed(()=>usable.value.filter(r=>r.score===9&&r.evidence==='full'&&r.recording));
  onMounted(async()=>{
    try{
      const rows=(await api('milestones')).rows;
      for(const row of rows)if(Object.hasOwn(row,'matchingSave'))matches.set(row.id,row.matchingSave);
      data.value=new Map(rows.map(r=>[r.id,r]));
    }
    catch(e){failure.value=e.message}
  });
  // Legacy summaries lack the precomputed match. Only ask for private recordings on the timing page, at most two in flight.
  // Retain the timing and event number, never the source code or prompts.
  Vue.watch(targets,(runs,_,cleanup)=>{
    if(!props.timing||demoSite)return;
    let cancelled=false;
    cleanup(()=>cancelled=true);
    const pending=runs.filter(r=>!matches.has(r.recording));
    async function read(){
      while(!cancelled&&pending.length){
        const r=pending.shift();
        try{
          const run=await api('benchmark',{id:r.recording});
          const match=await firstGradedSnapshot(run);
          if(!cancelled)matches.set(r.recording,match);
        }catch{if(!cancelled)matches.set(r.recording,null)}
      }
    }
    read();read();
  },{immediate:true});
  const first=r=>data.value.get(identity(r)).first;
  const jump=(r,label,point)=>link('viewer/'+(demoSite?'replay/':'bench/')+encodeURIComponent(identity(r))+
    (point?.seq?'/event/'+point.seq:''),label);
  const attempt=r=>jump(r,r.model.split('/').at(-1)+' · '+challenge(r.app));
  const time=(r,point)=>point?.ms!=null?jump(r,duration(point.ms),point):'—';
  const field=(label,filter,key)=>dropdown(label,filter,[['','All'],...[...new Set(props.attempts.map(r=>r[key]))].sort()
    .map(x=>[x,key==='app'?challenge(x):x])]);
  function waterfall(rows){
    const steps={reply:'Replied',call:'Valid tool call',edit:'Edited source',...(rows.some(r=>r.stage==='applet')?{examples:'Passed public examples',inspection:'Passed UI inspection'}:{}),syntax:'Passed syntax',test:'Passed a test',perfect:'Scored 9/9'};
    const hit=(r,k)=>k==='perfect'?r.score===9:!!first(r)[k];
    const chosen=Object.hasOwn(steps,miss.value)?miss.value:'';
    const subset=chosen?rows.filter(r=>!hit(r,chosen)):rows;
    const bars=Object.entries(steps).map(([key,title])=>{
      const count=rows.filter(r=>hit(r,key)).length;
      const pct=100*count/rows.length;
      return h('button',{type:'button',class:'waterfallRow','aria-pressed':chosen===key,onClick:()=>miss.value=chosen===key?'':key},[
        h('strong',title),h('span',{class:'countTrack'},h('span',{style:{width:pct+'%'}})),
        h('span',count+' / '+rows.length+' · '+Math.round(pct)+'%'),h('span',(rows.length-count)+' missing')
      ]);
    });
    return [h('h2','Which steps do models reach?'),
      h('p','Select a row to inspect attempts missing that evidence. Select it again to show all attempts. Counts are independent because models can skip steps.'),
      rows.some(r=>data.value.get(identity(r)).coverage!=='detailed')?h('p',{class:'noResults'},'Some recordings omit model replies, edits or checks. A missing event means the evidence is unavailable or the model skipped that step.'):null,
      h('div',{class:'capBars'},bars),
      h('p','Public examples and UI inspection apply to applets offering those tools. Passing a test refers to a model-written test. The independent grader awards 9/9. Missing evidence in a partial recording may reflect gaps in the log.'),
      subset.length?reportTable((chosen?'Missing “'+steps[chosen]+'”':'All attempts')+' · '+subset.length,
        ['Model and task','Valid call','Source edit','Syntax','Test passed','Grade','Stop'],
        subset.map(r=>[attempt(r),...['call','edit','syntax','test'].map(k=>time(r,first(r)[k])),
          r.score==null?'No submission':r.score+'/9',r.stopReason||'—'])):h('p','Every selected attempt reached this step.')];
  }
  function timing(rows){
    const wins=rows.filter(r=>r.score===9);
    const missing=targets.value.filter(r=>!matches.has(r.recording)).length;
    const known=wins.filter(r=>matches.get(r.recording));
    const after=known.reduce((n,r)=>n+matches.get(r.recording).after,0);
    const total=known.reduce((n,r)=>n+r.elapsedMs,0);
    const max=Math.max(1,...wins.map(r=>r.elapsedMs||0));
    const bars=wins.sort((a,b)=>(matches.get(b.recording)?.after??-1)-(matches.get(a.recording)?.after??-1)).map(r=>{
      const saved=matches.get(r.recording);
      const scale=relative.value?Math.max(1,r.elapsedMs):max;
      const bar=saved?h('div',{class:'timeTrack',title:duration(saved.ms)+' to save · '+duration(saved.after)+' after'},[
        h('span',{style:{width:100*saved.ms/scale+'%'}}),h('span',{style:{width:100*saved.after/scale+'%'}})
      ]):Number.isFinite(r.elapsedMs)?h('div',{class:'timeTrack unmatched',title:'Total time only · '+duration(r.elapsedMs)},[
        h('span',{style:{width:100*r.elapsedMs/scale+'%'}})
      ]):null;
      return [attempt(r),time(r,first(r).green),time(r,saved),saved?h('span',{'data-sort':saved.after},duration(saved.after)):'—',
        duration(r.elapsedMs),bar?h('div',{'data-sort':relative.value?(saved?saved.after/scale:null):r.elapsedMs},[bar]):'—',r.stopReason||'—'];
    });
    return [h('h2','When did the final 9/9 project first appear?'),
      h('p','A match is the first recorded save with the same file fingerprint as the project graded 9/9. Earlier versions may also have worked. Green tests are the model’s own checks.'),
      h('dl',{class:'reportNumbers'},[['Perfect apps',wins.length+' / '+rows.length],['Matched saves',known.length],['Time after save',known.length?duration(after):'—'],['Share of matched time',total?Math.round(100*after/total)+'%':'—']]
        .map(([label,n])=>h('div',[h('dt',label),h('dd',n)]))),
      missing?h('p',{role:'status'},'Reading local fingerprints · '+missing+' remaining'):null,
      wins.length?h('div',{class:'timeKey'},[...(known.length?[h('span','Time to matching save'),h('span','Time after save')]:[]),
        known.length<wins.length?h('span',{class:'unmatched'},'Total only · no matched save'):null,
        known.length||relative.value?h('label',{class:'analyticsCheck'},[h('input',{type:'checkbox',checked:relative.value,onChange:e=>relative.value=e.target.checked}),'Scale each session to 100%']):null]):null,
      wins.length?reportTable('Perfect submissions · '+wins.length,['Model and task','First green','Matching save','After save','Total','Session time','Stop'],bars):h('p','No 9/9 submissions in this selection.'),
      h('p','Time after save includes checks, explanations and other work. Only full local recordings with matching files contribute to the totals. Select a timestamp to inspect the event. Compact public replays omit file fingerprints.')];
  }
  return ()=>{
    const rows=usable.value;
    return h('section',[
      h('p',filtered.value.length+' application attempts selected · '+usable.value.length+' with milestone evidence. Shell tasks and hunts are outside this report.'),
      h('div',{class:'analyticsFilters'},[slots.default(),field('Application',task,'app'),field('Coding model',bot,'model')]),
      failure.value?h('p',{role:'alert'},failure.value):!data.value?h('p','Reading milestone evidence…'):
        !rows.length?h('p',{class:'noResults'},'No matching application recordings. Check the data source, build and model filters.'):
        h('div',[rows.length<filtered.value.length?h('p',(filtered.value.length-rows.length)+' attempts lack milestone recordings and are excluded.'):null,
          ...(props.timing?timing(rows):waterfall(rows))])
    ]);
  };
}};

const MilestoneReport={props:['attempts'],setup(props){
  const runs=Vue.shallowRef([]),error=ref(''),loading=ref(true);
  const model=ref(''),app=ref(''),mode=ref(''),coverage=ref(''),limit=ref(30);
  rememberFilters({bot:model,challenge:app,strategy:mode,coverage});
  async function refresh(){
    loading.value=true;error.value='';
    try{
      const ids=new Set(props.attempts.map(r=>r.recording||r.id));
      runs.value=(await api('milestones')).rows.filter(r=>ids.has(r.id));
    }
    catch(e){error.value=e.message}finally{loading.value=false}
  }
  onMounted(refresh);
  const field=(label,state,key)=>dropdown(label,state,[['','All'],...[...new Set(runs.value.map(r=>r[key]).filter(Boolean))].sort().map(x=>[x,key==='app'?challenge(x):x])]);
  const columns=Object.entries(milestones.labels);
  const table=reportTable;
  const path=r=>'viewer/'+(demoSite?'replay/':'bench/')+encodeURIComponent(r.id);
  const fmt=n=>n==null?'—':n.toFixed(2);
  return ()=>{
    const rows=runs.value.filter(r=>(!model.value||model.value===r.model)&&(!app.value||app.value===r.app)&&
      (!mode.value||mode.value===r.mode)&&(!coverage.value||coverage.value===r.coverage));
    const groups=Map.groupBy(rows,r=>r.model+' · '+r.provider+' · '+r.coverage);
    return h('section',[
      h('h2','Coding milestones'),
      loading.value?null:h('p',rows.length+' shown · '+runs.value.length+' recorded out of '+props.attempts.length+' application attempts. Shell tasks and hunts are outside this report.'),
      h('p','Each column records a first success. A model can skip a step. Follow a time to the event that earned it.'),
      h('div',{class:'analyticsFilters'},[field('Model',model,'model'),field('Challenge',app,'app'),field('Strategy',mode,'mode'),field('Recording',coverage,'coverage'),
        button('Refresh milestones',refresh,loading.value)]),
      loading.value?h('p','Reading recordings…'):error.value?h('p',{role:'alert'},error.value):!rows.length?h('p','No matching recorded application attempts.'):h('div',[
        table('Attempts reaching each milestone',['Model · provider · evidence','Runs',...Object.values(milestones.labels),'9/9','9/9 per hour','9/9 per USD'],
          [...groups].map(([name,rs])=>{
            const s=milestones.totals(rs);
            return [name,s.attempts,...Object.values(s.reached),s.completed,fmt(s.perHour),fmt(s.perDollar)];
          })),
        h('p','Counts show recorded evidence. Partial and public replays may omit replies, changes or checks. A dash means no evidence or missing timing or cost. Rates divide perfect runs by all attempt time or spend. Compare matched workloads.'),
        table('First evidence per attempt · '+rows.length,['Attempt','Strategy',...Object.values(milestones.labels),'Grade','Elapsed','USD','Public pass','Last edit','After public pass','Finish','Test count drops'],
          rows.map(r=>[
            link(path(r),r.model+' · '+challenge(r.app)),r.mode,...columns.map(([key])=>{
              const point=r.first[key];
              return point?link(path(r)+'/event/'+point.seq,point.ms==null?'#'+point.seq:duration(point.ms)):'—';
            }),
            (r.score==null?'No submission':r.score+'/9')+(r.providerError?' · Provider error':''),duration(r.elapsedMs),r.cost==null?'—':r.cost.toFixed(5),
            ...[r.finish?.verified,r.finish?.lastEdit].map(p=>p?link(path(r)+'/event/'+p.seq,p.ms==null?'#'+p.seq:duration(p.ms)):'—'),
            r.finish?.after?[r.finish.after.tools+' tools',duration(r.finish.after.ms),
              (r.finish.after.input??'—')+' in / '+(r.finish.after.output??'—')+' out'].join(' · '):'—',
            r.finish?[r.finish.answered==null?'':r.finish.answered?'Answer delivered':'No answer',r.finish.reason,
              r.finish.perfectAtLimit?'9/9 at limit':''].filter(Boolean).join(' · '):'—',r.finish?.drops??'—'
          ]),limit.value),
        rows.length>30?button(limit.value===30?'Show all':'Compact',()=>limit.value=limit.value===30?Infinity:30):null
      ]),
      h('p','After public pass includes later edits, verification and the final reply. Token totals include subsequent model calls. Test count drops require comparable runner summaries after test edits.'),
      h('p','Code in chat counts fenced blocks. Valid call requires tool success. Source edits exclude test files. Test passed requires changed tests and implementation. Source repair requires a failed syntax or test gate, a later source edit and success on the same gate. Test syntax fix records a syntax recovery after editing tests alone. Only the independent grader awards 9/9.')
    ]);
  };
}};
