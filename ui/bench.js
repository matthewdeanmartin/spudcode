'use strict';
function dropdown(label,field,items){return choice(label,field.value,items,x=>field.value=x)}
const shellOptions=[['auto','Automatic'],['tools','Structured tools only'],['bash','Bash only'],['powershell','PowerShell only'],['python_c','Python -c only'],['node_e','Node -e only'],['all','All four']];
const commandOptions=shell=>shell?.includes(',')?[...shellOptions,[shell,shell.split(',').join(' + ')]]:shellOptions;
const shellTitles={'shell-bash':'Bash','shell-powershell':'PowerShell','shell-python':'Python -c','shell-node':'Node -e'};
const huntTitles={'hunt-bash':'Hunt · Bash','hunt-powershell':'Hunt · PowerShell','hunt-python':'Hunt · Python -c','hunt-node':'Hunt · Node -e','hunt-tools':'Hunt · Structured tools','hunt-all':'Hunt · All tools'};
const appletCatalog=demoSite?[]:Applets.catalog.filter(a=>!['wasm','docker'].includes(a.target));
const challengeTitles={kiosk:'Kiosk blog',dating:'Second Date',password:'Password generator',reader:'Text reader',...(demoSite?{}:{...shellTitles,...huntTitles,...Object.fromEntries(appletCatalog.map(a=>[a.id,a.title]))})};
const appletMenus={tools:'File tools and checks',bash:'Browser Bash (simulated)',probes:'Browser Bash with Python and JavaScript snippets',ui:'File tools, checks and layout inspection',vision:'Layout inspection with screenshots'};
const runVariant=r=>[r.workflow,r.editingMode==='whole-files'?'Whole files':r.mode==='applet'?appletMenus[r.shell]:r.mode].filter(Boolean).join(' · ');
function downloadApplet(r){
  const spec=Artifact.benchmarkSpec(r);
  const app=Applets.create(r.task,r.target,r.files,spec);
  const data={format:'spud-applet-v2',schemaVersion:2,task:app.task,target:app.target,spec,files:app.project.snapshot()};
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download=r.app+'-'+r.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
const challenge=id=>challengeTitles[id]||id;
const denominator=r=>r.details?.checks?.length||r.total||(r.app?.startsWith('office-original-')?6:9);
const outcomeOptions=[['','All attempts'],['perfect','Perfect'],['partial','Partial'],['zero','Zero'],['ungraded','Ungraded']];
const artifactOptions=[['','Any artifact status'],['retained','With saved artifact'],['site','Websites'],['page','Forms'],['web','JavaScript functions'],['python','Python'],['missing','No artifact']];
function matchesGrade(r,outcome,artifact){
  const graded=Number.isFinite(r.score)&&!r.noResponse;
  const key=!graded?'ungraded':r.score===denominator(r)?'perfect':r.score===0?'zero':'partial';
  return (!outcome||key===outcome)&&(!artifact||(artifact==='retained'?r.hasArtifact:artifact==='missing'?!r.hasArtifact:r.target===artifact));
}
const scoreText=r=>r.noResponse?'Empty reply':r.providerError&&r.score==null?'Provider error':r.score==null?'—':r.score+'/'+denominator(r);
function demoLink(r){
  const preview=r.target==='site'||r.target==='page';
  const label=r.target==='site'?'Open website':r.target==='page'?'Open form':r.target==='web'?'Try JavaScript':'Open artifact';
  return link('viewer/bench/'+encodeURIComponent(r.recording||r.id)+'?view=artifact'+(preview?'&preview=1':''),label);
}
function appletResults(rows,app){
  if(!appletCatalog.some(a=>a.id===app))return null;
  const groups=new Map();
  for(const r of rows){
    if(!Number.isFinite(r.score)||r.status!=='finished')continue;
    const key=[r.model,r.provider,r.rubric,runLimit(r)].join(' · ');
    if(!Object.hasOwn(appletMenus,r.shell))continue;
    if(!groups.has(key))groups.set(key,Object.fromEntries(Object.keys(appletMenus).map(k=>[k,[]])));
    groups.get(key)[r.shell].push(r);
  }
  if(!groups.size)return null;
  function cell(group){
    if(!group.length)return '—';
    const mean=group.reduce((sum,r)=>sum+r.score,0)/group.length;
    const best=group.reduce((a,b)=>a.score>=b.score?a:b);
    return h('a',{href:routes.format('bench/'+best.id,{app}),'data-sort':mean},mean.toFixed(1)+' / 9 · '+group.length+' run'+(group.length===1?'':'s'));
  }
  const columns=Object.keys(appletMenus).filter(k=>['tools','bash'].includes(k)||rows.some(r=>r.shell===k));
  return h('section',[
    h('h3',challenge(app)),
    h('p','Mean grade by model, provider, rubric and limit. Open a score to inspect the highest graded artifact in that group. A dash means there is no graded attempt.'),
    reportTable('Tool menus',['Model and conditions',...columns.map(k=>appletMenus[k])],
      [...groups].map(([name,g])=>[name,...columns.map(k=>cell(g[k]))]))
  ]);
}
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
  const title=challenge(r.app||'dating')+' · '+r.model+' · '+(r.score==null?'No score':r.score+'/'+denominator(r));
  const note=compact?'Public replay. Prompts, arguments, source and raw results were omitted.':
    'Private recording. Review source and tool arguments before sharing.';
  const summary=[title,r.mode,r.shell,r.stopReason,duration(r.elapsedMs),r.rubric||"v1",note].filter(Boolean).join(' · ');
  const files=r.files??(r.details?.source?{'game.py':r.details.source}:{});
  const blocks=[['Run',summary],['Specification',r.checkpoint?.runtime?.spec?.prompt||r.prompt],['Grader diagnostic',r.details?.diagnostic||r.details?.failure]];
  if(r.mode==='hunt'&&r.originalScore!==undefined)blocks.push(['Grading versions','Recorded '+r.originalScore+'/9 · corrected '+r.score+'/9. The current grader normalizes relative paths and counts identical references once per answer.']);
  for(const c of checks){
    blocks.push([(c.passed?'PASS':'FAIL')+' · '+c.name,
      ['actions','input','expected','actual','nonFinite','error','diagnostic'].filter(k=>Object.hasOwn(c,k))
        .map(k=>k+'\n'+(typeof c[k]==='string'?c[k]:JSON.stringify(c[k]))).join('\n')||'Only the check result was recorded.']);
  }
  for(const [label,set] of r.mode==='hunt'?[['Investigation file',files]]:[['Submission',files],['Starter',r.initial||{}]]){
    for(const [path,content] of Object.entries(set))blocks.push([label+' · '+path,content]);
  }
  const benchmark={schemaVersion:2,summary,compact,prompt:r.prompt,id:r.id,model:r.model,provider:r.provider,app:r.app,started:r.started,score:r.score,
    shell:r.shell,strategy:r.strategy,cost:r.cost,blocks:blocks.filter(([k,v])=>v!=null&&(v!==''||k.startsWith('Submission · '))).map(([label,value])=>({label,text:String(value)}))};
  return {schemaVersion:2,title,events,benchmark,checkpoint:r.checkpoint,artifact:demoSite?undefined:Artifact.benchmark(r)};
}
const recordingLabels={full:'Full session',code:'Code + partial log',partial:'Partial log',public:'Public replay',scores:'Scores only'};
function recordingType(row){
  return row.evidence||(row.status==='recorded'||row.id&&(row.study||row.source==='Published')?'public':row.status?'partial':'scores');
}
function recordingPath(row,replay=false){
  replay=replay||demoSite||(!row.recording&&recordingType(row)==='public');
  const id=replay?row.id:row.recording||row.id;
  if(!id)throw Error('No recording for this score.');
  return 'viewer/'+(replay||demoSite?'replay/':'bench/')+encodeURIComponent(id);
}
function viewBenchmark(row,replay=false){
  go(recordingPath(row,replay));
}
async function loadBenchmark(id,replay){
  const row=await api('benchmark',{id});
  if(!row||replay&&row.status!=='recorded')throw Error('Public replay unavailable.');
  const r=!replay&&row.recording?await api('benchmark',{id:row.recording}):row;
  const snapshot=benchmarkSnapshot(r);
  snapshot.benchmark.source=r.id;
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
  const evidence=ref(''),outcome=ref(''),artifact=ref('');
  const history={model:ref(''),app:ref(''),mode:ref('')};
  const filter=ref('');
  if(!entry.setup)rememberFilters({...history,evidence,outcome,artifact,filter});
  if(['websites','zero','ungraded'].includes(evidence.value)){
    if(evidence.value==='websites'){artifact.value='site';outcome.value='perfect';evidence.value='artifact'}
    else{outcome.value=evidence.value;evidence.value=''}
  }
  const connection=ref(null),sampleId=ref(''),rerun=ref(null),ready=ref(false);
  const parallel=ref(2),plan=ref(''),order=ref([]),tries=ref(1),limit=ref(''),allowHosted=ref(false),queue=ref(null);
  const hosted=()=>order.value.some(m=>m.provider==='openrouter');
  function selection(){
    return {...connection.value,workflow:workflow.value,shell:appletShell.value,editingMode:editMode(),
      profileId:office()?.target==='site'?siteProfile.value:profileId.value,sampleId:sampleId.value};
  }
  function planFields(){
    return h('section',[
      dropdown('Run strategy',plan,[['','Single model'],['escalate','Model escalation · stop at first perfect score'],['repair','Escalating repair · keep the best submission'],['compare','Model comparison · run every configuration']]),
      !plan.value?null:[
        h('p','Choose a model, preset and workflow above. Add each configuration in order, starting with the least expensive. Only the listed configurations run.'),
        plan.value==='compare'?[h('label',['Concurrent browsers',formControl('input',{type:'number',min:1,max:4,value:parallel.value,onInput:e=>parallel.value=Number(e.target.value)})]),h('p','One job at a time on each local inference endpoint. Concurrent runs share hardware and can affect timings.')]:null,
        plan.value==='repair'?h('p','The next attempt receives the best graded files and score so far, including code from local attempts if you allow hosted models. Stops at the first perfect score.'):null,
        button('Add selected model',()=>order.value.push(selection()),!connection.value?.id||order.value.length>=12,'usa-button--outline'),
        h('ol',order.value.map((m,i)=>h('li',[
          h('strong',m.id),' · '+(m.endpoint||m.provider)+' · '+m.workflow+' · '+m.shell+' · '+(m.profileId||'Automatic'),
          button('Move up',()=>order.value.splice(i-1,0,...order.value.splice(i,1)),i===0,'usa-button--unstyled'),
          button('Remove',()=>order.value.splice(i,1),false,'usa-button--unstyled')
        ]))),
        h('label',['Attempts per model',formControl('input',{type:'number',min:1,max:5,value:tries.value,onInput:e=>tries.value=Number(e.target.value)})]),
        hosted()?[h('label',[formControl('input',{type:'checkbox',checked:allowHosted.value,onChange:e=>allowHosted.value=e.target.checked}),' Allow hosted models to receive the public challenge and code']),
          h('label',['Shared OpenRouter budget (USD)',formControl('input',{type:'number',min:0.001,step:0.001,value:limit.value,onInput:e=>limit.value=e.target.value})]),
          h('p','Each hosted request reserves the full context and output allowance at catalog rate ceilings. Missing charges stop the queue.')]:null
      ]
    ]);
  }
  const peer=ref(null);
  const runs=ref([]),current=ref(null),app=ref('meeting-web'),strategy=ref('guided'),tokens=ref(16000),error=ref(''),busy=ref(false);
  const shell=ref(context.value.shell||'auto');
  const layout=ref('a'),profileId=ref(''),hunt=()=>Object.hasOwn(huntTitles,app.value);
  const snippet=()=>hunt()||Object.hasOwn(shellTitles,app.value);
  const officeTasks=ref([]),published=ref([]),workflow=ref(entry.params.workflow||'guided');
  const custom=()=>published.value.find(a=>a.id===app.value);
  const office=()=>officeTasks.value.find(a=>a.id===app.value);
  const applet=()=>custom()||office()||appletCatalog.find(a=>a.id===app.value);
  const editingMode=ref('auto'),appletShell=ref('tools'),campaign=ref('');
  const siteProfile=ref('');
  const suiteStarter=()=>!applet()&&!snippet()&&strategy.value==='template';
  Vue.watch(profileId,id=>{const p=context.value.profiles?.items?.find(x=>x.id===id);if(suiteStarter())editingMode.value=p?.editingMode||'auto'});
  Vue.watch(siteProfile,id=>{const p=context.value.profiles?.items?.find(x=>x.id===id);editingMode.value=p?.editingMode||'auto'});
  const editMode=()=>['agent','agent-scripts','investigate'].includes(workflow.value)||appletShell.value!=='tools'?'tools':office()||suiteStarter()?editingMode.value:'tools';
  const editingMenu=()=>dropdown('Editing mode',editingMode,[['auto','Use preset editing mode'],['tools','File tools and public checks'],['whole-files','Whole files · no model tools']]);
  const taskChoice=Vue.computed({
    get:()=>applet()?.task||app.value,
    set:task=>{
      if(published.value.some(a=>a.id===task)){app.value=task;return}
      const first=officeTasks.value.find(a=>a.task===task);
      if(first){app.value=first.id;return}
      const same=appletCatalog.find(a=>a.target===applet()?.target&&a.task===task);
      app.value=same?.id||appletCatalog.find(a=>a.task===task)?.id||'meeting-web';
    }
  });
  function projectTypes(){
    const task=taskChoice.value;
    if(office())return dropdown('Office task',app,officeTasks.value.filter(a=>a.task===task).map(a=>[a.id,a.title]));
    const choices=appletCatalog.filter(a=>a.task===task).map(a=>[a.id,Applets.templates[a.target].title]);
    if(!choices.length)return null;
    return dropdown('Project type',app,choices);
  }
  Vue.watch(app,()=>{
    if(applet()){
      order.value=[];allowHosted.value=false;
      if(office())appletShell.value='tools';
      if(applet().target!=='page'&&['ui','vision'].includes(appletShell.value))appletShell.value='tools';
    }
    tokens.value=custom()?.tokens||16000;
  });
  if(appletCatalog.some(a=>a.id===entry.params.app))app.value=entry.params.app;
  let timer,closed=false;
  async function act(fn){error.value='';try{await fn()}catch(e){error.value=e.message}}
  async function view(id){if(current.value?.id!==id)peer.value=null;current.value=await api('benchmark',{id})}
  function runLink(item){
    const selected=current.value?.id===item.id;
    const query={...Object.fromEntries(Object.entries(history).map(([k,v])=>[k,v.value])),outcome:outcome.value,artifact:artifact.value,evidence:evidence.value,filter:filter.value};
    return h('a',{key:item.id,class:['runItem',{selected}],href:routes.format('bench/'+encodeURIComponent(item.id),query),
      'aria-current':selected?'page':undefined},[
      h('strong',challenge(item.app)),h('b',scoreText(item)),
      h('span',[item.model,item.outcome,runVariant(item),recordingLabels[recordingType(item)]].filter(Boolean).join(' · ')),
      item.id.startsWith('batch-')?h('small','Local batch · '+new Date(item.started).toLocaleString()):null
    ]);
  }
  function chooseRun(id,compare){
    go('bench/'+encodeURIComponent(id),{...routeParams(),compare});
  }
  async function update(){
    const data=await api('runs');
    runs.value=data.rows;busy.value=data.busy;queue.value=data.queue;
    for(const row of data.rows)if(row.benchName)challengeTitles[row.app]=row.benchName+' · '+row.app.split('-').at(-1);
    if(current.value?.status==='running')await view(current.value.id);
    if(!current.value&&entry.run){
      if(!runs.value.some(r=>r.id===entry.run))throw Error('Recording unavailable on this installation.');
      await view(entry.run);
      if(entry.params.compare){
        if(!runs.value.some(r=>r.id===entry.params.compare&&r.app===current.value.app))throw Error('Comparison unavailable for this challenge.');
        peer.value=await api('benchmark',{id:entry.params.compare});
      }
    }
    if(!current.value&&['artifact','websites'].includes(evidence.value)){
      const first=runs.value.find(r=>matchesEvidence(r)&&(!history.app.value||r.app===history.app.value));
      if(first)await view(first.id);
      return;
    }
    if(!current.value&&runs.value.length){
      const first=runs.value.find(r=>r.app===history.app.value)||runs.value.find(r=>r.status==='running')||
        (demoSite&&runs.value.find(r=>r.app==='kiosk'&&r.mode==='guided'&&r.model==='qwen/qwen3-14b'))||runs.value[0];
      await view(first.id);
    }
  }
  const runList=ref(null);
  function revealSelected(){
    const list=runList.value,item=list?.querySelector('.runItem.selected');
    if(!item)return;
    const head=list.querySelector('.filterRuns').getBoundingClientRect();
    const rect=item.getBoundingClientRect();
    if(rect.top<head.bottom||rect.bottom>list.getBoundingClientRect().bottom)
      list.scrollTop+=rect.top-head.bottom;
  }
  const resize=new ResizeObserver(revealSelected);
  Vue.watch(runList,list=>{
    resize.disconnect();
    if(list)resize.observe(list);
  });
  async function poll(){
    const initial=!current.value;
    await act(update);
    if(initial&&!closed){
      await nextTick();
      revealSelected();
      document.fonts.ready.then(()=>{if(!closed)revealSelected()});
    }
    if(!closed&&busy.value)timer=setTimeout(poll,1250);
  }
  onMounted(()=>{
    if(!entry.setup)poll();
    else if(!demoSite)act(async()=>{
      officeTasks.value=(await api('office-tasks')).items;
      published.value=await api('bench-pack',{action:'catalog'})||[];
      for(const b of published.value)challengeTitles[b.id]=b.title;
      if(entry.params.app?.startsWith('studio-')&&!published.value.some(b=>b.id===entry.params.app))throw Error('That benchmark version is unavailable.');
      if(published.value.some(b=>b.id===entry.params.app)||officeTasks.value.some(t=>t.id===entry.params.app))app.value=entry.params.app;
      if(entry.params.rerun){
        const r=await api('benchmark',{id:entry.params.rerun});
        if(r.app!==app.value||r.mode!=='applet'||r.batch?.parent)throw Error('Choose a supported fresh browser run.');
        await nextTick();
        workflow.value=r.workflow||'guided';tokens.value=r.tokenLimit||16000;
        appletShell.value=Object.hasOwn(appletMenus,r.shell)?r.shell:'tools';
        (office()?.target==='site'?siteProfile:profileId).value=r.profileId||r.tuning?.presetId||'';
        sampleId.value=r.sampleId||'';
        await nextTick();
        editingMode.value=r.editingMode||'tools';
        rerun.value={provider:r.provider,id:r.model,endpoint:r.localEndpoint};
      }
      ready.value=true;
    });
  });
  onUnmounted(()=>{closed=true;resize.disconnect();clearTimeout(timer)});
  function start(){
    busy.value=true;
    act(async()=>{
      const r=await api('start-bench',{...selection(),selected:connection.value?.id,model:connection.value?.id,app:app.value,mode:'applet',
        tokens:Number(tokens.value),campaign:campaign.value,...plan.value?{plan:plan.value,parallel:parallel.value,order:order.value,tries:tries.value,
          allowHosted:allowHosted.value,limit:Number(limit.value)}:{}});
      go(r.id?'bench/'+r.id:'bench',{app:app.value});
    }).finally(()=>busy.value=false);
  }
  function setupPage(){
    const state=context.value,c=connection.value;
    const webPreset=state.profiles?.items?.find(p=>p.target==='site'&&p.provider===c?.provider&&p.model===c?.id);
    const recommended=c&&c.id===state.model&&c.provider===state.provider&&(c.provider==='openrouter'||c.endpoint===state.endpoint)?state.profiles?.recommendation:state.profiles?.items?.find(p=>p.origin==='bundled'&&p.provider===c?.provider&&p.model===c?.id)?.id;
    const missing=applet()&&applet().target!=='docker'&&context.value.extras?.bench===false;
    return h('main',{id:'main',tabindex:-1,class:'wrap panel benchSetup'},[
      h('div',{class:'benchHeading'},[h('h1','New Benchmark Run'),link('bench','Benchmark Runs'),h('a',{target:'_blank',rel:'noopener',href:'./docs/author-benchmarks.html'},'How to design and grade a benchmark')]),
      feedback(error.value),
      h('section',{class:'chooser'},[
        rerun.value?h('p','Settings copied from a saved run. Review the model and current preset versions before starting.'):null,
        ready.value&&context.value.provider?h(ProviderPicker,{value:rerun.value,key:editMode(),editingMode:editMode(),state:context.value,mode:'benchmark',onChoice:v=>connection.value=v}):null,
        h('p','Uses a fresh project in a local headless browser. Your open files are excluded. Run logs include code and tool arguments.'),
        h('div',{class:'columns'},[
          dropdown('Challenge',taskChoice,[...published.value.map(b=>[b.id,b.title]),['meeting','Meeting calculator'],
            ...(officeTasks.value.length?[['office-data','Office · Data Applets'],['office-sites','Office · Interactive websites'],['office-functions','Office · JavaScript functions'],['office-classics','Office · Original tasks and fixtures']]:[]),
            ...Object.entries(Applets.tasks).filter(([id])=>id!=='meeting').map(([id,t])=>[id,t.title])]),
          projectTypes(),
          applet()?dropdown('Tools',appletShell,Object.entries(appletMenus).filter(([k])=>k==='tools'||!['agent','investigate'].includes(workflow.value)&&state.extras?.bash&&['bash','probes'].includes(k)||applet().target==='page'&&['ui','vision'].includes(k))):hunt()?h('p','Scavenger hunt · inspect a small project and cite the exact file and line for nine questions. The tool menu is fixed.'):snippet()?h('p','Fixed interpreter · two public samples and nine unseen ledgers. Only the last explicit submission is graded.'):dropdown('Strategy',strategy,[['agent','Agent tools only'],['guided','Guided checks'],['template','Guided with starter'],['tdd','Test first with starter']])
        ]),
        h('div',[infoTip('About challenge choices','A challenge is the specification to run. Office collections have a second selector for the individual task. Create your own challenge in Benchmark Studio.'),link('studio','Create a challenge in Benchmark Studio')]),
        hunt()?dropdown('Investigation layout',layout,[['a','A · original paths'],['b','B · alternate paths and reversed mixed menu']]):null,
        suiteStarter()?editingMenu():null,
        office()&&!['agent','agent-scripts','investigate'].includes(workflow.value)?editingMenu():null,
        office()?.target==='site'?h('div',[
          dropdown('Website preset',siteProfile,[['','Automatic · recommended preset'],['startup','Startup defaults'],...(state.profiles?.items||[]).filter(p=>p.scope==='harness').map(p=>[p.id,p.name+' v'+p.version])]),
          webPreset&&webPreset.id!==siteProfile.value?button('Use recommended website preset',()=>siteProfile.value=webPreset.id,false,'usa-button--outline'):null
        ]):null,
        applet()&&appletShell.value==='vision'?h('p','Choose a model that accepts images and tools. Each inspection sends two screenshots of the generated form to that model. Image charges may apply.'):null,
        applet()?h(WorkflowPicker,{label:'Workflow',methods:true,browser:true,agent:true,scripts:true,investigate:true,value:workflow.value,onChange:v=>{workflow.value=v;if(['agent','investigate'].includes(v))appletShell.value='tools'}}):null,
        custom()?h('p',custom().target+' · '+custom().total+' published checks. Each run starts from a separate copy.'):
        office()?.task==='office-data'?h('div',[
          h('p','The starter handles CSV and Excel offline. The grader checks real uploads, calculations, controls and downloads on synthetic data.'),
          button('Download sample CSV',()=>downloadArtifact(office().id+'.csv',office().sample,'text/csv'),false,'usa-button--outline'),
          disclosure('Read the task',[h('p',{style:'white-space:pre-wrap;overflow-wrap:anywhere'},office().brief)],{key:'data-task'})
        ]):office()?h('p',editingMode.value==='whole-files'?'SpudCode supplies the current files and runs public checks. The model returns complete files without calling tools.':office().target==='site'?
          '18 turns and 32 tool calls. Deliver HTML, CSS and JavaScript. Scoring covers the files, controls, layout and six interactions.':
          '10 turns and 18 tool calls. Scoring covers one public example and eight hidden cases.'):
        applet()?h('p','Applet trial · Eight model turns and 16 tool calls. The grader uses nine unseen cases.'):h('div',{class:'columns'},[
          dropdown('Model tuning',sampleId,[['','Use harness sampling or provider defaults'],...(context.value.profiles?.items||[]).filter(p=>p.scope==='sampling').map(p=>[p.id,p.name])]),
          editMode()==='whole-files'?h('p','SpudCode runs browser checks after saving each batch of files. The model receives no tools.'):null,
          dropdown('Harness',profileId,[['','Automatic · recommended preset'],['startup','Startup defaults'],...(context.value.profiles?.items||[]).filter(p=>p.scope!=='sampling').map(p=>[p.id,p.name+(p.version?' v'+p.version:'')+(p.scope?'':' · legacy combined')])])
        ]),
        suiteStarter()&&recommended&&recommended!==profileId.value?button('Use recommended preset',()=>{sampleId.value='';profileId.value=recommended},false,'usa-button--outline'):null,
        !applet()&&editMode()==='tools'&&profileId.value?h('p',snippet()?'The challenge fixes the command menu.':'The harness profile supplies the command tools.'):null,
        applet()||editMode()==='whole-files'?null:hunt()?link('analytics/hunt','Compare scavenger hunts'):snippet()?link('analytics/shells','Compare command benchmarks'):profileId.value?null:dropdown('Command tools',shell,commandOptions(shell.value)),
        applet()?dropdown('Sampling preset',sampleId,[['','Model defaults'],...(state.profiles?.items||[]).filter(p=>p.scope==='sampling').map(p=>[p.id,p.name])]):null,
        applet()&&office()?.target!=='site'?dropdown('Harness preset',profileId,[['','Automatic · recommended'],['startup','Startup defaults'],...(state.profiles?.items||[]).filter(p=>p.scope==='harness').map(p=>[p.id,p.name])]):null,
        planFields(),
        h('label',['Campaign (optional)',formControl('input',{type:'text',maxLength:80,value:campaign.value,onInput:e=>campaign.value=e.target.value,placeholder:'Group these runs in Analytics'})]),
        h('label',['Output token limit',formControl('input',{type:'number',min:500,max:200000,step:500,value:tokens.value,onInput:e=>tokens.value=e.target.value}),
          h('span',{class:'usa-hint'},'Counts every token the model writes, including thinking. Slow and fast computers get the same chance. 16,000 suits most tasks here.')]),
        missing?feedback('Browser benchmarks require the full install. Stop SpudCode and run make web or npm run web.','warning'):null,
        context.value.benchmark?link('bench/'+context.value.benchmark,'View running benchmark'):button(plan.value?'Start queue':'Start benchmark',start,!ready.value||missing||busy.value||(plan.value?!order.value.length||hosted()&&(!allowHosted.value||!(Number(limit.value)>0)):!connection.value?.id))
      ])
    ]);
  }
  if(entry.setup)return setupPage;
  function matchesEvidence(item){
    if(!matchesGrade(item,outcome.value,artifact.value))return false;
    if(evidence.value==='zero')return item.score===0;
    if(evidence.value==='ungraded')return item.noResponse||item.providerError;
    if(evidence.value==='websites')return item.target==='site'&&item.score===denominator(item)&&item.hasArtifact&&!item.recording;
    if(evidence.value==='artifact')return item.hasArtifact&&!item.recording;
    return !evidence.value||recordingType(item)===evidence.value;
  }
  return ()=>{
    const filters=Object.entries(history);
    const visible=runs.value.filter(item=>matchesEvidence(item)&&filters.every(([key,f])=>!f.value||(key==='mode'?item.workflow||item.mode:item[key])===f.value)&&[item.app,challenge(item.app),item.model,item.mode,item.stopReason,item.hosts,item.outcome,item.campaign].join(' ').toLowerCase().includes(filter.value.toLowerCase()));
    const r=visible.some(row=>row.id===current.value?.id)?current.value:null;
    const related=r?.batch?runs.value.filter(item=>item.batch?.id===r.batch.id).sort((a,b)=>a.batch.index-b.batch.index):[];
    const pair=r?.tag&&runs.value.find(item=>item.tag&&item.app===r.app&&item.model===r.model&&item.mode===(r.mode==='Neutral'?'Greeting':'Neutral'));
    return h('main',{id:'main',tabindex:-1,class:'wrap panel benchHistory'},[
      h('div',{class:'benchHeading'},[
        h('div',[h('h1','Benchmark Runs'),infoTip('About benchmark playback','These models come from recorded runs. Playback works even when no model is connected.')]),
        !demoSite?h('div',[
          link('studio','Benchmark Studio'),
          link('analytics/recordings?evidence=websites','Passing websites'),
          formControl('input',{id:'trace-import',type:'file',hidden:true,accept:'.json','aria-label':'Private trace',onChange:inspectFile}),
          button('Import trace…',()=>document.getElementById('trace-import').click(),false,'usa-button--unstyled'),
          h('a',{class:'newBenchmark',href:routes.format('bench/new',{app:history.app.value||r?.app})},'New Benchmark Run')
        ]):null
      ]),
      feedback(error.value),
      queue.value?h('section',[
        h('h2','Benchmark queue'),
        h('p',{role:'status'},queue.value.plan+(queue.value.winner?' · All checks passed':'')+(queue.value.ledger.limit?' · USD '+queue.value.ledger.spent.toFixed(5)+' charged or held of '+queue.value.ledger.limit:'')),
        feedback(queue.value.ledger.block),
        h('ol',queue.value.rows.map((row,index)=>h('li',[
          row.run?link('bench/'+row.run,row.model):row.model,' · attempt '+row.attempt+' · '+row.status,
          row.score!=null?' · '+row.score+'/'+row.total:null,row.reason?' · '+row.reason:null,
          ['running','queued'].includes(row.status)?button('Cancel attempt '+(index+1),()=>act(()=>api('stop-attempt',{queue:queue.value.id,index})),false,'usa-button--unstyled'):null
        ])))
      ]):null,
      busy.value?h('div',{class:'activeBenchmark'},[
        link('bench/'+runs.value.find(item=>item.status==='running')?.id,'Benchmark in progress'),
        button(queue.value?'Stop queue':'Stop benchmark',()=>act(()=>api('stop-bench')),false,'usa-button--secondary')
      ]):null,
      related.length>1?reportTable('Comparison · '+r.batch.plan,['Model','Workflow and tools','Attempt','Grade','Seconds','Reported USD'],
        related.map(x=>[link('bench/'+x.id,x.model),runVariant(x),x.batch.attempt,scoreText(x),x.elapsedMs==null?'—':(x.elapsedMs/1000).toFixed(1),Number.isFinite(x.cost)?x.cost.toFixed(6):'—'])):null,
      inspection.value?h(Inspector,{data:inspection.value,source:inspection.value.source,onClose:()=>inspection.value=null}):null,
      h('div',{class:'historyFilters'},[...filters.map(([key,f])=>{
        const label={model:'model',mode:'strategy',app:'challenge'}[key];
        const choices=[...new Set(runs.value.map(row=>key==='mode'?row.workflow||row.mode:row[key]))].sort();
        return dropdown(label[0].toUpperCase()+label.slice(1),f,[['','All'],...choices.map(value=>[value,key==='app'?challenge(value):value])]);
      }),
        dropdown('Recording detail',evidence,[['','All recordings'],...demoSite?[]:[['artifact','With final artifacts']],...Object.entries(recordingLabels).filter(([k])=>k!=='scores')])
      ]),
      toolPanel('runOutcomes',[
        dropdown('Artifact',artifact,artifactOptions),
        ...outcomeOptions.map(([id,title])=>actionButton(title,()=>outcome.value=id,{'aria-pressed':outcome.value===id}))
      ]),
      appletResults(visible,history.app.value),
      h('div',{class:'runGrid'},[
        h('section',{ref:runList},[h('div',{class:'filterRuns'},[h('h2','Runs · '+visible.length),
          formControl('input',{type:'search','aria-label':'Filter runs',placeholder:'Model, challenge or strategy',value:filter.value,onInput:e=>filter.value=e.target.value})]),!visible.length?h('p',runs.value.length?'No matching runs.':'No runs yet.'):null,
          evidence.value==='artifact'?h('p','One entry per local submission. Interrupted attempts can retain partial work.'):null,
          ...visible.map(item=>item.hasArtifact&&item.target==='site'&&!demoSite?
            h('div',{key:item.id},[runLink(item),demoLink(item)]):runLink(item))]),
        r?h('section',{class:'inspect'},[
          h('h2',challenge(r.app)+' · '+scoreText(r)),
          h('strong',r.model),
          r.batch?.parent?link('bench/'+r.batch.parent,'Open the submission this run repaired'):null,
          r.outcome||r.hosts||r.editingMode?h('p',[r.outcome,r.hosts,r.editingMode==='whole-files'?'Whole files':null].filter(Boolean).join(' · ')):null,
          r.events.at(-1)?.granite?h('p',sessionTrace.projection(r.events.at(-1).granite)):null,
          h('div',{class:'runActions'},[
            !demoSite&&r.mode==='applet'&&!r.batch?.parent&&r.status==='finished'&&!['wasm','docker'].includes(r.target)?link('bench/new?app='+encodeURIComponent(r.app)+'&rerun='+encodeURIComponent(r.id),'Run again with these settings'):null,
            !demoSite&&(r.hasArtifact||Artifact.benchmark(r))?demoLink(r):null,
            r.events.length?link(recordingPath(r),r.recording?'Private recording':'View recording'):null,
            !demoSite&&context.value.library&&(r.hasArtifact||Artifact.benchmark(r))?link('viewer/bench/'+encodeURIComponent(r.recording||r.id)+'?continue=1','Continue as project'):null,
            r.recording?link(recordingPath(r,true),'Public replay'):null,
            !demoSite&&r.status!=='recorded'?button('Benchmark X-ray',()=>inspection.value={title:r.model,source:'viewer/bench/'+encodeURIComponent(r.id),events:r.events.slice()},false,'usa-button--unstyled'):null
          ]),
          h('p',[runVariant(r),r.status,r.rubric||"v1",r.stopReason,r.elapsedMs?Math.round(r.elapsedMs/1000)+'s':null].filter(Boolean).join(' · ')),
          !demoSite&&r.status==='running'?progressStrip(r.events,{limit:r.tokenLimit,live:r.live,busy:true}):null,
          r.tokenLimit&&r.outputTokens!=null?h('p',(r.tokensEstimated?'About ':'')+r.outputTokens.toLocaleString()+' of '+r.tokenLimit.toLocaleString()+' output tokens used'):null,
          r.best?h('p','An earlier save passed '+r.best.score+'/'+r.best.total+' checks.'):null,
          r.diagnostics?h('p',[r.diagnostics.output!=null?r.diagnostics.output+' output tokens':null,
            r.diagnostics.reasoning!=null?r.diagnostics.reasoning+' reasoning tokens':null,
            r.diagnostics.cutoffs?r.diagnostics.cutoffs+' length cutoffs':null,...r.diagnostics.issues].filter(Boolean).join(' · ')):null,
          r.mode==='applet'?h('div',[
            h('p',r.app.startsWith('studio-')?'Published version · '+denominator(r)+' required checks':r.target==='site'?'Three delivery checks and six interactions on the rendered website.':r.target==='page'?'Nine cases submitted through the generated form.':'Nine behavior checks on the entry function.'),
            r.originalScore!=null?h('p','Rechecked saved files · Original score '+r.originalScore+'/9'):null,
            r.details?.failure?feedback(r.details.failure):null,
            r.details?.checks?.length?h('ul',{class:'checkResults'},r.details.checks.map(c=>h('li',{class:c.passed?'gain':'loss'},(c.passed?'Pass · ':'Fail · ')+c.name+(c.error?' · '+c.error:'')))):null,
            r.files&&r.target!=='docker'?button('Download browser project',()=>act(()=>downloadApplet(r)),false,'usa-button--outline'):null
          ]):h('p',Object.hasOwn(huntTitles,r.app)?'Nine exact file and line checks. Inspect the session to compare references.':Object.hasOwn(shellTitles,r.app)?'Nine independent input files. The score measures the submitted command.':r.app==='kiosk'?'Score measures store behavior. Browser UI unverified.':r.app==='password'?'Nine policy and output checks. No security certification.':r.app==='reader'?'Nine paging and bookmark checks.':'Nine terminal transcripts.'),
          r.checkNames&&r.passed?h('ol',{class:'checkResults'},r.checkNames.map((name,i)=>
            h('li',[h('strong',{class:r.passed[i]?'gain':'loss'},r.passed[i]?'Pass · ':'Fail · '),name]))):null,
          r.finding?h('p',r.finding):null,
          r.providerError?feedback(r.score==null?'Provider interrupted this session. Excluded from scoring.':'Provider error during this session. Any saved submission was still graded.'):null,
          pair?button('Compare '+pair.mode.toLowerCase()+' starter',()=>chooseRun(r.id,pair.id)):null,
          h('label',['Compare with',formControl('select',{value:peer.value?.id||'',onChange:e=>chooseRun(r.id,e.target.value)},[
            h('option',{value:''},'Choose another run'),...runs.value.filter(x=>x.app===r.app&&x.id!==r.id).map(x=>h('option',{value:x.id},x.model+' · '+runVariant(x)+' · '+scoreText(x)))
          ])]),
          window.replay?h(window.replay,{run:r,key:r.id,peer:peer.value}):h('pre',r.events.map(e=>[e.kind,e.name,e.target,e.text].filter(Boolean).join(' ')).join('\n'))
        ]):null
      ])
    ]);
  };
}};
