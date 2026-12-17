'use strict';
const MilestoneReport={setup(){
  const runs=Vue.shallowRef([]),error=ref(''),loading=ref(true);
  const model=ref(''),app=ref(''),mode=ref(''),coverage=ref(''),limit=ref(30);
  rememberFilters({bot:model,challenge:app,strategy:mode,coverage});
  async function refresh(){
    loading.value=true;error.value='';
    try{runs.value=(await api('milestones')).rows}
    catch(e){error.value=e.message}finally{loading.value=false}
  }
  onMounted(refresh);
  const field=(label,state,key)=>dropdown(label,state,[['','All'],...[...new Set(runs.value.map(r=>r[key]).filter(Boolean))].sort().map(x=>[x,key==='app'?challenge(x):x])]);
  const columns=Object.entries(milestones.labels);
  const table=(caption,head,rows)=>h('div',{class:'dataScroll',tabindex:0,role:'region','aria-label':caption},[
    h('table',[h('caption',caption),h('thead',h('tr',head.map(k=>h('th',{scope:'col'},k)))),
      h('tbody',rows.map(row=>h('tr',row.map((v,i)=>i?h('td',v):h('th',{scope:'row'},v)))))])
  ]);
  const path=r=>'viewer/'+(demoSite?'replay/':'bench/')+encodeURIComponent(r.id);
  const fmt=n=>n==null?'—':n.toFixed(2);
  return ()=>{
    const rows=runs.value.filter(r=>(!model.value||model.value===r.model)&&(!app.value||app.value===r.app)&&
      (!mode.value||mode.value===r.mode)&&(!coverage.value||coverage.value===r.coverage));
    const groups=Map.groupBy(rows,r=>r.model+' · '+r.provider+' · '+r.coverage);
    return h('section',[
      h('h2','Coding milestones'),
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
          rows.slice(0,limit.value).map(r=>[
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
          ])),
        limit.value<rows.length?button('Show more attempts',()=>limit.value+=30):null
      ]),
      h('p','After public pass includes later edits, verification and the final reply. Token totals include subsequent model calls. Test count drops require comparable runner summaries after test edits.'),
      h('p','Code in chat counts fenced blocks. Valid call requires tool success. Source edits exclude test files. Test passed requires changed tests and implementation. Source repair requires a failed syntax or test gate, a later source edit and success on the same gate. Test syntax fix records a syntax recovery after editing tests alone. Only the independent grader awards 9/9.')
    ]);
  };
}};
