'use strict';
// All calculations use recorded outcomes. No command or program is run here.
function summarizeTools(rows,tool,family){
  const models=new Map(),calls=[];
  for(const r of rows){
    if(!models.has(r.model))models.set(r.model,{runs:0,used:0,calls:0,ok:0,flags:0,sumRate:0});
    const m=models.get(r.model);
    m.runs++;
    const selected=r.calls.filter(c=>c.tool===tool&&(!family||c.family===family));
    if(selected.length){
      m.used++;
      m.sumRate+=selected.filter(c=>c.ok).length/selected.length;
    }
    for(const c of selected){
      m.calls++;if(c.ok)m.ok++;
      if(c.ok&&c.issue)m.flags++;
      calls.push({...c,run:r});
    }
  }
  return {models,calls};
}
if(typeof module!=='undefined')module.exports={summarizeTools};
const ToolReport={props:['attempts'],setup(props){
  const tool=ref('bash'),family=ref(''),app=ref(''),model=ref(''),issue=ref(''),limit=ref(15);
  rememberFilters({tool,family,toolApp:app,toolModel:model,issue});
  const runs=Vue.shallowRef([]),loading=ref(false),error=ref('');
  async function load(){
    loading.value=true;error.value='';
    try{
      const ids=new Set(props.attempts.map(r=>r.recording||r.id));
      runs.value=(await api('tool-metrics')).rows.filter(r=>ids.has(r.id));
      if(!runs.value.some(r=>r.calls.some(c=>c.tool===tool.value)))tool.value=runs.value.find(r=>r.calls.length)?.calls[0].tool||'';
    }
    catch(e){error.value=e.message}
    finally{loading.value=false}
  }
  onMounted(load);
  const unique=xs=>[...new Set(xs.filter(Boolean))].sort();
  function field(label,state,choices,all){
    const items=all?[['',all],...choices]:choices;
    return h('label',[label,h('select',{class:'usa-select','aria-label':label,value:state.value,onChange:e=>{
      state.value=e.target.value;limit.value=15;
      if(state===tool)family.value='';
      if(state!==issue)issue.value='';
    }},items.map(([k,v])=>h('option',{value:k},v)))]);
  }
  const pairs=xs=>xs.map(k=>[k,k]);
  const table=reportTable;
  const note=s=>h('p',{class:'reportNote'},s);
  const short=m=>m.split('/').at(-1);
  return ()=>{
    if(error.value)return h('p',{class:'error'},error.value);
    if(loading.value)return note('Reading recording summaries…');
    const all=runs.value,toolNames=unique(all.flatMap(r=>r.calls.map(c=>c.tool)));
    const rows=all.filter(r=>(!app.value||r.app===app.value)&&(!model.value||r.model===model.value));
    const {models,calls}=summarizeTools(rows,tool.value,family.value);
    const shell=tool.value==='bash',ok=calls.filter(c=>c.ok).length;
    const flagged=calls.filter(c=>c.ok&&c.issue).length;
    const counts=new Map();
    for(const c of calls)if(c.issue||!c.ok){
      const reason=c.issue||'Unspecified';
      counts.set(reason,(counts.get(reason)||0)+1);
    }
    const issues=[...counts].sort((a,b)=>b[1]-a[1]);
    const examples=calls.filter(c=>issue.value==='all'||(issue.value?(c.issue||(!c.ok?'Unspecified':''))===issue.value:c.issue||!c.ok));
    const families=unique(all.flatMap(r=>r.calls.map(c=>c.family)).concat('PowerShell','Python -c'));
    const clipped=calls.filter(c=>c.clipped).length;
    const batches=rows.filter(r=>r.activity).sort((a,b)=>b.activity.requested-a.activity.requested);
    const asserted=calls.filter(c=>c.expectation);
    return h('section',[
      h('div',{class:'reportHead'},[h('h2','Tool outcomes'),!demoSite?button('Refresh',load,false,'usa-button--outline'):null]),
      note(demoSite?'Public replays retain tool status only. The installed app can also analyze commands and diagnostics.':
        all.length+' of '+props.attempts.length+' selected attempts have tool records. Counts include runs that never called the selected tool. Public copies and score summaries are excluded.'),
      h('div',{class:'analyticsFilters'},[
        field('Tool',tool,pairs(toolNames)),shell&&!demoSite?field('Command family',family,pairs(families),'All Bash calls'):null,
        field('Challenge',app,unique(all.map(r=>r.app)).map(k=>[k,challenge(k)]),'All challenges'),
        field('Model',model,unique(all.map(r=>r.model)).map(m=>[m,short(m)]),'All models')
      ]),
      h('dl',{class:'reportNumbers'},[['Recorded runs',rows.length],['Calls',calls.length],['Reported OK',ok],['Reported failures',calls.length-ok],
        ...(!demoSite&&shell?[['Check zero exits',flagged]]:[])].map(([k,v])=>h('div',[h('dt',k),h('dd',v)]))),
      asserted.length?note('Declared expectations · '+asserted.filter(c=>c.expectation==='passed').length+' passed · '+
        asserted.filter(c=>c.expectation==='failed').length+' failed · '+asserted.filter(c=>c.expectation==='inconclusive').length+' inconclusive'):null,
      batches.length?table('Busiest runs across tools · challenge and model filters · missing counts shown as —',
        ['Recording','Requested','Dispatched','Reused','Rejected','Skipped','Largest batch'],
        batches.map(r=>[h('a',{href:'#/viewer/bench/'+r.id},short(r.model)+' · '+challenge(r.app)),
          ...['requested','dispatched','reused','rejected','skipped','largest'].map(k=>String(r.activity[k]??'—'))]),5):null,
      note(shell?'Ordinary Bash calls report exit status. Shell benchmarks also require the sample to match. A failing test can be useful and a zero exit can hide an earlier error. Each run may contribute many calls.':
        'The tool reports its own outcome. A rejected edit or failing test can still give the model useful feedback.'),
      shell&&!demoSite?note('Command families estimate the first recognized launcher, with priority for npm and npx in compound commands. '+clipped+' calls have only a command prefix. A dash means no observations.'):null,
      table('Observed outcomes by model',['Model','Runs using tool / runs','OK / calls','OK rate','Mean per run','Failed',...(!demoSite&&shell?['Check zero exits']:[])],
        [...models].sort((a,b)=>b[1].calls-a[1].calls).map(([name,m])=>[
          h('span',{title:name},short(name)),m.used+' / '+m.runs,m.calls?m.ok+' / '+m.calls:'—',
          m.calls?Math.round(100*m.ok/m.calls)+'%':'—',m.used?Math.round(100*m.sumRate/m.used)+'%':'—',m.calls?m.calls-m.ok:'—',...(!demoSite&&shell?[m.calls?m.flags:'—']:[])
        ])),
      note('Mean per run gives each run that used the selection equal weight. A single long session can otherwise dominate the OK rate.'),
      !calls.length?note('No calls recorded for this selection. There is no evidence to rank these models.'):null,
      calls.length?h('section',[
        h('h3','Review calls'),
        note('Each call gets at most one diagnostic label from its output. Check the transcript for intent and context.'),
        field('Diagnostic',issue,[['all','All calls'],...issues.map(([k,n])=>[k,k+' ('+n+')'])],'Failures and warnings'),
        examples.length?table('Matching calls · '+examples.length,['Model','Challenge','Run score','Diagnostic','Recording'],
          examples.map(c=>[short(c.run.model),challenge(c.run.app),scoreText(c.run),c.issue||(c.ok?'OK':'Unspecified'),
            h('a',{href:'#/viewer/'+(demoSite?'replay':'bench')+'/'+encodeURIComponent(c.run.id)+'/event/'+c.seq},'Event #'+c.seq)]),limit.value):note('No matches. Select All calls to see successful calls.'),
        examples.length>15?button(limit.value===15?'Show all':'Compact',()=>limit.value=limit.value===15?Infinity:15,false,'usa-button--outline'):null
      ]):null
    ]);
  };
}};
