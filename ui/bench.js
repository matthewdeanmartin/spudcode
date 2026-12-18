'use strict';
function dropdown(label,field,items){
  return h('label',[label,h('select',{'aria-label':label,class:'usa-select',value:field.value,onChange:e=>field.value=e.target.value},
    items.map(([id,title])=>h('option',{value:id},title)))]);
}
const shellOptions=[['auto','Automatic'],['tools','Structured tools only'],['bash','Bash only'],['powershell','PowerShell only'],['python_c','Python -c only'],['node_e','Node -e only'],['all','All four']];
const commandOptions=shell=>shell?.includes(',')?[...shellOptions,[shell,shell.split(',').join(' + ')]]:shellOptions;
const shellTitles={'shell-bash':'Bash','shell-powershell':'PowerShell','shell-python':'Python -c','shell-node':'Node -e'};
const huntTitles={'hunt-bash':'Hunt · Bash','hunt-powershell':'Hunt · PowerShell','hunt-python':'Hunt · Python -c','hunt-node':'Hunt · Node -e','hunt-tools':'Hunt · Structured tools','hunt-all':'Hunt · All tools'};
const challengeTitles={kiosk:'Kiosk blog',dating:'Second Date',password:'Password generator',reader:'CLI reader',...(demoSite?{}:{...shellTitles,...huntTitles})};
const challenge=id=>challengeTitles[id]||id;
const scoreText=r=>r.providerError&&r.score==null?'Provider error':r.score==null?'—':r.score+'/9';
// Adapt both private recordings and compact public replays to the session renderer.
function benchmarkSnapshot(r){
  if(!Array.isArray(r?.events)||!r.events.length)throw Error('No recorded events yet.');
  const compact=r.status==='recorded';
  let number=0;
  const events=r.events.map((e,i)=>{
    const row={...e,seq:e.seq??i+1};
    if(e.kind==='tool'){
      row.id??=++number;
      if(compact)row.publicReplay=true;
      else if(!e.ok&&!e.issue&&/^TDD \d+ · /.test(e.text))row.issue='blocked';
    }
    if(e.kind==='stop')row.reason??=r.stopReason;
    return row;
  });
  const checks=r.details?.checks??r.passed?.map?.((passed,i)=>({name:r.checkNames?.[i]||'Check '+(i+1),passed}))??[];
  const title=challenge(r.app||'dating')+' · '+r.model+' · '+(r.score==null?'No score':r.score+'/9');
  const note=compact?'Public replay. Prompts, arguments, source and raw results were omitted.':
    'Private recording. Review source and tool arguments before sharing.';
  const summary=[title,r.mode,r.shell,r.stopReason,duration(r.elapsedMs),r.rubric||"v1",note].filter(Boolean).join(' · ');
  const files=r.files??(r.details?.source?{'game.py':r.details.source}:{});
  const blocks=[['Run',summary],['Specification',r.prompt],['Grader diagnostic',r.details?.diagnostic||r.details?.failure]];
  if(r.mode==='hunt'&&r.originalScore!==undefined)blocks.push(['Grading versions','Recorded '+r.originalScore+'/9 · corrected '+r.score+'/9. The current grader normalizes relative paths and counts identical references once per answer.']);
  for(const c of checks){
    blocks.push([(c.passed?'PASS':'FAIL')+' · '+c.name,
      ['input','expected','actual','error','diagnostic'].filter(k=>c[k]!=null).map(k=>k+'\n'+c[k]).join('\n')||'Only the check result was recorded.']);
  }
  for(const [label,set] of r.mode==='hunt'?[['Investigation file',files]]:[['Submission',files],['Starter',r.initial||{}]]){
    for(const [path,content] of Object.entries(set))blocks.push([label+' · '+path,content]);
  }
  const benchmark={summary,compact,blocks:blocks.filter(([k,v])=>v!=null&&(v!==''||k.startsWith('Submission · '))).map(([label,value])=>({label,text:String(value)}))};
  return {title,events,benchmark};
}
const recordingLabels={full:'Full session',code:'Code + partial log',partial:'Partial log',public:'Public replay',scores:'Scores only'};
function recordingType(row){
  return row.evidence||(row.status==='recorded'||row.id&&(row.study||row.source==='Published')?'public':row.status?'partial':'scores');
}
function viewBenchmark(row,replay=false){
  replay=replay||demoSite||(!row.recording&&recordingType(row)==='public');
  const id=replay?row.id:row.recording||row.id;
  if(!id)throw Error('No recording for this score.');
  go('viewer/'+(replay||demoSite?'replay/':'bench/')+encodeURIComponent(id));
}
async function loadBenchmark(id,replay){
  const row=await api('benchmark',{id});
  if(!row||replay&&row.status!=='recorded')throw Error('Public replay unavailable.');
  const r=!replay&&row.recording?await api('benchmark',{id:row.recording}):row;
  const snapshot=benchmarkSnapshot(r);
  if(row.study){
    snapshot.benchmark.blocks.unshift({label:'Investigation',text:row.finding});
    if(row.originalScore!==row.score){
      snapshot.benchmark.blocks.unshift({label:'Grading versions',text:'Reader v1 awarded '+row.originalScore+'/9. On the same source, the calibrated v2 grader awarded '+row.score+'/9. Private files retain the original transcript.'});
    }
  }
  return snapshot;
}
pages.bench={setup(){
  const inspection=ref(null),entry=destination.value;
  async function inspectFile(e){
    const file=e.target.files[0];
    if(!file)return;
    e.target.value='';
    error.value='';
    try{
      if(file.size>32*1024*1024)throw Error('Choose a trace under 32 MiB.');
      const run=JSON.parse(await file.text());
      if(!Array.isArray(run.events)||!run.events.length||run.events.length>10000||
        !run.events.every(row=>row&&typeof row.kind==='string'&&Number.isSafeInteger(row.seq)&&Number.isFinite(row.at)))
        throw Error('Choose a private SpudCode run JSON with numbered events.');
      openViewer(benchmarkSnapshot(run));
    }catch(err){error.value=err instanceof SyntaxError?'Invalid benchmark JSON.':err.message}
  }
  const evidence=ref('');
  const history={model:ref(''),app:ref(''),mode:ref('')};
  rememberFilters({...history,evidence});
  const finding=ref(false),diagnostic=ref('');
  async function discover(){
    finding.value=true;diagnostic.value='';ids.value=[];model.value='';
    try{
      ids.value=(await api('models')).ids;
      model.value=ids.value.includes(context.value.model)?context.value.model:ids.value[0]||'';
      if(!model.value)diagnostic.value='No models loaded. Load one on your server and retry.';
    }catch(e){diagnostic.value=e.message}finally{finding.value=false}
  }
  const peer=ref(null),filter=ref('');
  const runs=ref([]),current=ref(null),ids=ref([]),model=ref(''),app=ref('kiosk'),strategy=ref('guided'),seconds=ref(766),error=ref(''),busy=ref(false);
  const shell=ref(context.value.shell||'auto');
  const layout=ref('a'),profileId=ref(''),hunt=()=>Object.hasOwn(huntTitles,app.value);
  const snippet=()=>hunt()||Object.hasOwn(shellTitles,app.value);
  Vue.watch(app,()=>{if(snippet())seconds.value=Math.min(seconds.value,480)});
  let timer,closed=false;
  async function act(fn){error.value='';try{await fn()}catch(e){error.value=e.message}}
  async function view(id){if(current.value?.id!==id)peer.value=null;current.value=await api('benchmark',{id})}
  function chooseRun(id,compare){
    go('bench/'+encodeURIComponent(id),{...routeParams(),compare});
  }
  async function update(){
    const data=await api('runs');
    runs.value=data.rows;busy.value=data.busy;
    if(current.value?.status==='running')await view(current.value.id);
    if(!current.value&&entry.run){
      if(!runs.value.some(r=>r.id===entry.run))throw Error('Recording unavailable on this installation.');
      await view(entry.run);
      if(entry.params.compare){
        if(!runs.value.some(r=>r.id===entry.params.compare&&r.app===current.value.app))throw Error('Comparison unavailable for this challenge.');
        peer.value=await api('benchmark',{id:entry.params.compare});
      }
    }
    if(!current.value&&runs.value.length)await view((runs.value.find(r=>r.status==='running')||runs.value.find(r=>r.app==='kiosk'&&r.mode==='guided'&&r.model==='qwen/qwen3-14b')||runs.value[0]).id);
  }
  async function poll(){
    await act(update);
    if(!closed&&busy.value)timer=setTimeout(poll,1250);
  }
  onMounted(()=>{
    poll();
    if(!demoSite)discover();
  });
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  function start(){
    act(async()=>{
      const r=await api('start-bench',{provider:context.value.provider,selected:context.value.model,model:model.value,app:app.value,variant:hunt()?layout.value:undefined,profileId:profileId.value,mode:hunt()?'hunt':snippet()?'shell':strategy.value,shell:shell.value,seconds:Number(seconds.value)});
      chooseRun(r.id);
    });
  }
  return ()=>{
    const r=current.value;
    const filters=Object.entries(history);
    const visible=runs.value.filter(item=>(!evidence.value||recordingType(item)===evidence.value)&&filters.every(([key,f])=>!f.value||item[key]===f.value)&&[item.app,challenge(item.app),item.model,item.mode,item.stopReason].join(' ').toLowerCase().includes(filter.value.toLowerCase()));
    const pair=r?.tag&&runs.value.find(item=>item.tag&&item.app===r.app&&item.model===r.model&&item.mode===(r.mode==='Neutral'?'Greeting':'Neutral'));
    return panel('Benchmarks',[
      demoSite?null:h('section',{class:'chooser'},[
        h('h2',context.value.provider==='openrouter'?'Run with OpenRouter':'Run on this machine'),
        h('p',context.value.provider==='openrouter'?'OpenRouter charges may apply. Only the benchmark project is sent. Grading runs in local Docker.':'Uses a fresh Docker project and your local model. Your open files are excluded. Run logs include code and tool arguments.'),
        h('div',{class:'columns'},[
          dropdown('Model',model,ids.value.map(id=>[id,id.split(/[\\/]/).at(-1)])),
          dropdown('Challenge',app,Object.entries(challengeTitles)),
          hunt()?h('p','Scavenger hunt · inspect a small project and cite the exact file and line for nine questions. The tool menu is fixed.'):snippet()?h('p','Fixed interpreter · two public samples and nine unseen ledgers. Only the last explicit submission is graded.'):dropdown('Strategy',strategy,[['agent','Agent tools only'],['guided','Guided checks'],['template','Guided with starter'],['tdd','Test first with starter']])
        ]),
        hunt()?dropdown('Investigation layout',layout,[['a','A · original paths'],['b','B · alternate paths and reversed mixed menu']]):null,
        dropdown('Benchmark profile',profileId,[['','Benchmark defaults'],...(context.value.profiles?.items||[]).map(p=>[p.id,p.name])]),
        profileId.value?h('p',snippet()?'Uses profile sampling and harness settings. The challenge fixes the command menu.':'The selected profile supplies sampling, harness settings and command tools.'):null,
        hunt()?link('analytics/hunt','Compare scavenger hunts'):snippet()?link('analytics/shells','Compare command benchmarks'):profileId.value?null:dropdown('Command tools',shell,commandOptions(shell.value)),
        h('label',['Session limit in seconds ',h('input',{type:'number',min:1,max:snippet()?480:766,value:seconds.value,onInput:e=>seconds.value=e.target.value})]),
        busy.value?button('Stop benchmark',()=>act(()=>api('stop-bench')),false,'usa-button--secondary'):button('Start benchmark',start,!model.value),
        diagnostic.value?h('p',{role:'status'},[diagnostic.value,' ',link('models','Provider settings'),' ',button('Retry',discover,finding.value,'usa-button--unstyled')]):null
      ]),
      error.value?h('p',{class:'error'},error.value):null,
      !demoSite?h('details',{class:'credit'},[
        h('summary','Inspect a private benchmark trace'),
        h('p','Open an exported JSON run from this computer. It stays in this tab. Older runs may omit model inputs, outputs and file edits.'),
        h('label',['Private trace ',h('input',{type:'file',accept:'.json',onChange:inspectFile})])
      ]):null,
      inspection.value?h(Inspector,{data:inspection.value,source:inspection.value.source,onClose:()=>inspection.value=null}):null,
      h('h2','Run history'),link('analytics/milestones','Compare coding milestones'),
      h('p','These models come from recorded runs. Playback works even when no model is connected.'),
      h('div',{class:'historyFilters'},filters.map(([key,f])=>{
        const label={model:'model',mode:'strategy',app:'challenge'}[key];
        const choices=[...new Set(runs.value.map(row=>row[key]))].sort();
        return dropdown('Recorded '+label,f,[['','All'],...choices.map(value=>[value,key==='app'?challenge(value):value])]);
      })),
      h('div',{class:'runGrid'},[
        h('section',[h('div',{class:'filterRuns'},[h('h2','Runs · '+visible.length),
          h('input',{type:'search','aria-label':'Filter runs',placeholder:'Model, challenge or strategy',value:filter.value,onInput:e=>filter.value=e.target.value})]),!visible.length?h('p',runs.value.length?'No matching runs.':'No runs yet.'):null,
          dropdown('Recording detail',evidence,[['','All recordings'],...Object.entries(recordingLabels).filter(([k])=>k!=='scores')]),
          ...visible.map(item=>button(challenge(item.app)+' · '+scoreText(item)+' · '+item.model.split(/[\\/]/).at(-1)+' · '+item.mode+' · '+recordingLabels[recordingType(item)]+(item.id.startsWith('batch-')?' · Local batch '+new Date(item.started).toLocaleString():''),()=>chooseRun(item.id),false,'usa-button--unstyled runItem '+(r?.id===item.id?'selected':'')))]),
        r?h('section',{class:'inspect'},[
          h('h2',challenge(r.app)+' · '+scoreText(r)),
          h('strong',r.model),
          r.events.at(-1)?.granite?h('p',sessionTrace.projection(r.events.at(-1).granite)):null,
          button(r.evidence==='full'?'Read transcript in Session Viewer':r.recording?'Open private recording in Session Viewer':'Open in Session Viewer',()=>act(()=>viewBenchmark(r)),!r.events.length),
          r.recording?button('View public replay',()=>act(()=>viewBenchmark(r,true)),false,'usa-button--outline'):null,
          !demoSite&&r.status!=='recorded'?button('Benchmark X-ray',()=>inspection.value={title:r.model,source:'viewer/bench/'+encodeURIComponent(r.id),events:r.events.slice()}):null,
          h('p',[r.mode,r.status,r.rubric||"v1",r.stopReason,r.elapsedMs?Math.round(r.elapsedMs/1000)+'s':null].filter(Boolean).join(' · ')),
          h('p',Object.hasOwn(huntTitles,r.app)?'Nine exact file and line checks. Inspect the session to compare references.':Object.hasOwn(shellTitles,r.app)?'Nine independent input files in fresh Docker containers. The score measures the submitted command.':r.app==='kiosk'?'Score measures store behavior. Browser UI unverified.':r.app==='password'?'Nine policy and output checks. No security certification.':r.app==='reader'?'Nine paging and bookmark checks.':'Nine terminal transcripts.'),
          r.checkNames&&r.passed?h('ol',{class:'checkResults'},r.checkNames.map((name,i)=>
            h('li',[h('strong',{class:r.passed[i]?'gain':'loss'},r.passed[i]?'Pass · ':'Fail · '),name]))):null,
          r.finding?h('p',r.finding):null,
          r.providerError?h('p',{class:'error'},r.score==null?'Provider interrupted this session. Excluded from scoring.':'Provider error during this session. Any saved submission was still graded.'):null,
          pair?button('Compare '+pair.mode.toLowerCase()+' starter',()=>chooseRun(r.id,pair.id)):null,
          h('label',['Compare with',h('select',{class:'usa-select',value:peer.value?.id||'',onChange:e=>chooseRun(r.id,e.target.value)},[
            h('option',{value:''},'Choose another run'),...runs.value.filter(x=>x.app===r.app&&x.id!==r.id).map(x=>h('option',{value:x.id},x.model+' · '+x.mode+' · '+scoreText(x)))
          ])]),
          window.replay?h(window.replay,{run:r,key:r.id,peer:peer.value}):h('pre',r.events.map(e=>[e.kind,e.name,e.target,e.text].filter(Boolean).join(' ')).join('\n'))
        ]):null
      ])
    ]);
  };
}};
