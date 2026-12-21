'use strict';
function dropdown(label,field,items){return choice(label,field.value,items,x=>field.value=x)}
const shellOptions=[['auto','Automatic'],['tools','Structured tools only'],['bash','Bash only'],['powershell','PowerShell only'],['python_c','Python -c only'],['node_e','Node -e only'],['all','All four']];
const commandOptions=shell=>shell?.includes(',')?[...shellOptions,[shell,shell.split(',').join(' + ')]]:shellOptions;
const shellTitles={'shell-bash':'Bash','shell-powershell':'PowerShell','shell-python':'Python -c','shell-node':'Node -e'};
const huntTitles={'hunt-bash':'Hunt · Bash','hunt-powershell':'Hunt · PowerShell','hunt-python':'Hunt · Python -c','hunt-node':'Hunt · Node -e','hunt-tools':'Hunt · Structured tools','hunt-all':'Hunt · All tools'};
const appletCatalog=demoSite?[]:Applets.catalog.filter(a=>!['wasm','docker'].includes(a.target));
const challengeTitles={kiosk:'Kiosk blog',dating:'Second Date',password:'Password generator',reader:'Text reader',...(demoSite?{}:{...shellTitles,...huntTitles,...Object.fromEntries(appletCatalog.map(a=>[a.id,a.title]))})};
const appletMenus={tools:'File tools and checks',bash:'Browser Bash (simulated)',probes:'Browser Bash with Python and JavaScript snippets',ui:'File tools, checks and layout inspection',vision:'Layout inspection with screenshots'};
const runVariant=r=>r.editingMode==='whole-files'?'Whole files':r.mode==='applet'?appletMenus[r.shell]:r.mode;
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
const scoreText=r=>r.noResponse?'*/9 · Empty replies':r.providerError&&r.score==null?'Provider error':r.score==null?'—':r.score+'/'+denominator(r);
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
    const key=[r.model,r.provider,r.rubric,r.seconds].join(' · ');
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
    h('p','Mean grade by model, provider, rubric and time limit in seconds. Open a score to inspect the highest graded artifact in that group. A dash means there is no graded attempt.'),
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
  const evidence=ref('');
  const history={model:ref(''),app:ref(''),mode:ref('')};
  const filter=ref('');
  if(!entry.setup)rememberFilters({...history,evidence,filter});
  const connection=ref(null),sampleId=ref('');
  const peer=ref(null);
  const runs=ref([]),current=ref(null),app=ref('meeting-web'),strategy=ref('guided'),seconds=ref(150),error=ref(''),busy=ref(false);
  const shell=ref(context.value.shell||'auto');
  const layout=ref('a'),profileId=ref(''),hunt=()=>Object.hasOwn(huntTitles,app.value);
  const snippet=()=>hunt()||Object.hasOwn(shellTitles,app.value);
  const officeTasks=ref([]);
  const office=()=>officeTasks.value.find(a=>a.id===app.value);
  const applet=()=>office()||appletCatalog.find(a=>a.id===app.value);
  const appletLimit=()=>office()?.target==='site'?300:150;
  const editingMode=ref('auto'),appletShell=ref('tools'),campaign=ref('');
  const siteProfile=ref('');
  const suiteStarter=()=>!applet()&&!snippet()&&strategy.value==='template';
  Vue.watch(profileId,id=>{const p=context.value.profiles?.items?.find(x=>x.id===id);if(suiteStarter())editingMode.value=p?.editingMode||'auto'});
  Vue.watch(siteProfile,id=>{const p=context.value.profiles?.items?.find(x=>x.id===id);editingMode.value=p?.editingMode||'auto'});
  const editMode=()=>office()||suiteStarter()?editingMode.value:'tools';
  const editingMenu=()=>dropdown('Editing mode',editingMode,[['auto','Use preset editing mode'],['tools','File tools and public checks'],['whole-files','Whole files · no model tools']]);
  const taskChoice=Vue.computed({
    get:()=>applet()?.task||app.value,
    set:task=>{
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
      seconds.value=Math.min(seconds.value,appletLimit());
      if(office())appletShell.value='tools';
      if(applet().target!=='page'&&['ui','vision'].includes(appletShell.value))appletShell.value='tools';
      if(applet().target==='docker'&&appletShell.value==='probes')appletShell.value='bash';
    }else if(snippet())seconds.value=Math.min(seconds.value,480);
  });
  if(appletCatalog.some(a=>a.id===entry.params.app))app.value=entry.params.app;
  let timer,closed=false;
  async function act(fn){error.value='';try{await fn()}catch(e){error.value=e.message}}
  async function view(id){if(current.value?.id!==id)peer.value=null;current.value=await api('benchmark',{id})}
  function runLink(item){
    const selected=current.value?.id===item.id;
    const query={...Object.fromEntries(Object.entries(history).map(([k,v])=>[k,v.value])),evidence:evidence.value,filter:filter.value};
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
      if(officeTasks.value.some(t=>t.id===entry.params.app))app.value=entry.params.app;
    });
  });
  onUnmounted(()=>{closed=true;resize.disconnect();clearTimeout(timer)});
  function start(){
    busy.value=true;
    act(async()=>{
      const r=await api('start-bench',{campaign:campaign.value,editingMode:editMode(),...connection.value,selected:connection.value.id,model:connection.value.id,sampleId:applet()?'':sampleId.value,app:app.value,variant:hunt()?layout.value:undefined,profileId:office()?.target==='site'?siteProfile.value:applet()?'':profileId.value,mode:applet()?'applet':hunt()?'hunt':snippet()?'shell':strategy.value,shell:applet()?appletShell.value:shell.value,seconds:Number(seconds.value)});
      go('bench/'+r.id,{app:app.value});
    }).finally(()=>busy.value=false);
  }
  function setupPage(){
    const state=context.value,c=connection.value;
    const webPreset=state.profiles?.items?.find(p=>p.target==='site'&&p.provider===c?.provider&&p.model===c?.id);
    const recommended=c&&c.id===state.model&&c.provider===state.provider&&(c.provider==='openrouter'||c.endpoint===state.endpoint)?state.profiles?.recommendation:state.profiles?.items?.find(p=>p.origin==='bundled'&&p.provider===c?.provider&&p.model===c?.id)?.id;
    const missing=applet()&&applet().target!=='docker'&&context.value.extras?.bench===false;
    return h('main',{id:'main',tabindex:-1,class:'wrap panel benchSetup'},[
      h('div',{class:'benchHeading'},[h('h1','New benchmark'),link('bench','Benchmark history'),h('a',{target:'_blank',rel:'noopener',href:'./docs/author-benchmarks.html'},'How to design and grade a benchmark')]),
      feedback(error.value),
      h('section',{class:'chooser'},[
        context.value.provider?h(ProviderPicker,{key:editMode(),editingMode:editMode(),state:context.value,mode:'benchmark',onChoice:v=>connection.value=v}):null,
        h('p','Uses a fresh project in a local headless browser. Your open files are excluded. Run logs include code and tool arguments.'),
        h('div',{class:'columns'},[
          dropdown('Challenge',taskChoice,[['meeting','Meeting calculator'],
            ...(officeTasks.value.length?[['office-data','Office · Data Applets'],['office-sites','Office · Interactive websites'],['office-functions','Office · JavaScript functions'],['office-classics','Office · Original tasks and fixtures']]:[]),
            ...Object.entries(Applets.tasks).filter(([id])=>id!=='meeting').map(([id,t])=>[id,t.title])]),
          projectTypes(),
          office()?editingMenu():applet()?dropdown('Tools',appletShell,Object.entries(appletMenus).filter(([k])=>k==='tools'||state.extras?.bash&&['bash','probes'].includes(k)||applet().target==='page'&&['ui','vision'].includes(k))):hunt()?h('p','Scavenger hunt · inspect a small project and cite the exact file and line for nine questions. The tool menu is fixed.'):snippet()?h('p','Fixed interpreter · two public samples and nine unseen ledgers. Only the last explicit submission is graded.'):dropdown('Strategy',strategy,[['agent','Agent tools only'],['guided','Guided checks'],['template','Guided with starter'],['tdd','Test first with starter']])
        ]),
        hunt()?dropdown('Investigation layout',layout,[['a','A · original paths'],['b','B · alternate paths and reversed mixed menu']]):null,
        suiteStarter()?editingMenu():null,
        office()?.target==='site'?h('div',[
          dropdown('Website preset',siteProfile,[['','Automatic · recommended preset'],['startup','Startup defaults'],...(state.profiles?.items||[]).filter(p=>p.scope==='harness').map(p=>[p.id,p.name+' v'+p.version])]),
          webPreset&&webPreset.id!==siteProfile.value?button('Use recommended website preset',()=>siteProfile.value=webPreset.id,false,'usa-button--outline'):null
        ]):null,
        applet()&&appletShell.value==='vision'?h('p','Choose a model that accepts images and tools. Each inspection sends two screenshots of the generated form to that model. Image charges may apply.'):null,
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
        h('label',['Campaign (optional)',formControl('input',{type:'text',maxLength:80,value:campaign.value,onInput:e=>campaign.value=e.target.value,placeholder:'Group these runs in Analytics'})]),
        h('label',['Session limit in seconds ',formControl('input',{type:'number',min:1,max:applet()?appletLimit():snippet()?480:766,value:seconds.value,onInput:e=>seconds.value=e.target.value})]),
        missing?feedback('Browser benchmarks require the full install. Stop SpudCode and run make web or npm run web.','warning'):null,
        context.value.benchmark?link('bench/'+context.value.benchmark,'View running benchmark'):button('Start benchmark',start,missing||!connection.value?.id||busy.value)
      ])
    ]);
  }
  if(entry.setup)return setupPage;
  function matchesEvidence(item){
    if(evidence.value==='zero')return item.score===0;
    if(evidence.value==='ungraded')return item.noResponse||item.providerError;
    if(evidence.value==='websites')return item.target==='site'&&item.score===9&&item.hasArtifact&&!item.recording;
    if(evidence.value==='artifact')return item.hasArtifact&&!item.recording;
    return !evidence.value||recordingType(item)===evidence.value;
  }
  return ()=>{
    const r=current.value;
    const filters=Object.entries(history);
    const visible=runs.value.filter(item=>matchesEvidence(item)&&filters.every(([key,f])=>!f.value||item[key]===f.value)&&[item.app,challenge(item.app),item.model,item.mode,item.stopReason,item.hosts,item.outcome,item.campaign].join(' ').toLowerCase().includes(filter.value.toLowerCase()));
    const pair=r?.tag&&runs.value.find(item=>item.tag&&item.app===r.app&&item.model===r.model&&item.mode===(r.mode==='Neutral'?'Greeting':'Neutral'));
    return h('main',{id:'main',tabindex:-1,class:'wrap panel benchHistory'},[
      h('div',{class:'benchHeading'},[
        h('div',[h('h1','Benchmark history'),infoTip('About benchmark playback','These models come from recorded runs. Playback works even when no model is connected.')]),
        !demoSite?h('div',[
          link('bench/studio','Bench Studio'),
          link('analytics/recordings?evidence=websites','Passing websites'),
          formControl('input',{id:'trace-import',type:'file',hidden:true,accept:'.json','aria-label':'Private trace',onChange:inspectFile}),
          button('Import trace…',()=>document.getElementById('trace-import').click(),false,'usa-button--unstyled'),
          h('a',{class:'newBenchmark',href:routes.format('bench/new',{app:history.app.value||r?.app})},'New benchmark')
        ]):null
      ]),
      feedback(error.value),
      busy.value?h('div',{class:'activeBenchmark'},[
        link('bench/'+runs.value.find(item=>item.status==='running')?.id,'Benchmark in progress'),
        button('Stop benchmark',()=>act(()=>api('stop-bench')),false,'usa-button--secondary')
      ]):null,
      inspection.value?h(Inspector,{data:inspection.value,source:inspection.value.source,onClose:()=>inspection.value=null}):null,
      h('div',{class:'historyFilters'},[...filters.map(([key,f])=>{
        const label={model:'model',mode:'strategy',app:'challenge'}[key];
        const choices=[...new Set(runs.value.map(row=>row[key]))].sort();
        return dropdown(label[0].toUpperCase()+label.slice(1),f,[['','All'],...choices.map(value=>[value,key==='app'?challenge(value):value])]);
      }),
        dropdown('Recording detail',evidence,[['','All recordings'],...demoSite?[]:[['zero','Zero scores'],['ungraded','Empty replies and provider errors'],['websites','Passing websites'],['artifact','With final artifacts']],...Object.entries(recordingLabels).filter(([k])=>k!=='scores')])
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
          r.outcome||r.hosts||r.editingMode?h('p',[r.outcome,r.hosts,r.editingMode==='whole-files'?'Whole files':null].filter(Boolean).join(' · ')):null,
          r.events.at(-1)?.granite?h('p',sessionTrace.projection(r.events.at(-1).granite)):null,
          h('div',{class:'runActions'},[
            !demoSite&&(r.hasArtifact||Artifact.benchmark(r))?demoLink(r):null,
            r.events.length?link(recordingPath(r),r.recording?'Private recording':'View recording'):null,
            !demoSite&&context.value.library&&(r.hasArtifact||Artifact.benchmark(r))?link('viewer/bench/'+encodeURIComponent(r.recording||r.id)+'?continue=1','Continue as project'):null,
            r.recording?link(recordingPath(r,true),'Public replay'):null,
            !demoSite&&r.status!=='recorded'?button('Benchmark X-ray',()=>inspection.value={title:r.model,source:'viewer/bench/'+encodeURIComponent(r.id),events:r.events.slice()},false,'usa-button--unstyled'):null
          ]),
          h('p',[runVariant(r),r.status,r.rubric||"v1",r.stopReason,r.elapsedMs?Math.round(r.elapsedMs/1000)+'s':null].filter(Boolean).join(' · ')),
          r.diagnostics?h('p',[r.diagnostics.output!=null?r.diagnostics.output+' output tokens':null,
            r.diagnostics.reasoning!=null?r.diagnostics.reasoning+' reasoning tokens':null,
            r.diagnostics.cutoffs?r.diagnostics.cutoffs+' length cutoffs':null,...r.diagnostics.issues].filter(Boolean).join(' · ')):null,
          r.mode==='applet'?h('div',[
            h('p',r.target==='site'?'Three delivery checks and six interactions on the rendered website.':r.target==='page'?'Nine cases submitted through the generated form.':'Nine behavior checks on the entry function.'),
            r.originalScore!=null?h('p','Rechecked saved files · Original score '+r.originalScore+'/9'):null,
            r.details?.failure?feedback(r.details.failure):null,
            r.details?.checks?.length?h('ul',{class:'checkResults'},r.details.checks.map(c=>h('li',{class:c.passed?'gain':'loss'},(c.passed?'Pass · ':'Fail · ')+c.name+(c.error?' · '+c.error:'')))):null,
            r.files&&r.target!=='docker'?button('Download browser project',()=>act(()=>downloadApplet(r)),false,'usa-button--outline'):null
          ]):h('p',Object.hasOwn(huntTitles,r.app)?'Nine exact file and line checks. Inspect the session to compare references.':Object.hasOwn(shellTitles,r.app)?'Nine independent input files in fresh Docker containers. The score measures the submitted command.':r.app==='kiosk'?'Score measures store behavior. Browser UI unverified.':r.app==='password'?'Nine policy and output checks. No security certification.':r.app==='reader'?'Nine paging and bookmark checks.':'Nine terminal transcripts.'),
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

if(!demoSite)pages.benchStudio={setup(){
  const key='spudcode.studio.draft.v1';
  const held=Vue.shallowRef([]),grade=ref(''),source=ref(''),report=ref([]);
  let controller;
  onUnmounted(()=>controller?.abort());
  async function privatePack(event){
    const file=event.target.files[0];event.target.value='';
    if(!file)return;
    if(file.size>16384)throw Error('Use a private JSON file under 16 KiB.');
    const examples=JSON.parse(await file.text());
    if(!Array.isArray(examples)||!examples.length||examples.length>64||
      examples.some(pair=>!Array.isArray(pair)||pair.length!==2))
      throw Error('Choose up to 64 private [input, expected] pairs.');
    held.value=examples;grade.value='';
  }
  async function evaluate(target,text,pairs,signal){
    const results=[];
    for(const [input,expected] of pairs){
      signal.throwIfAborted();
      const runner=browserRuntime({target});
      try{
        const actual=await runner.execute({target,source:text,inputs:[input]},signal);
        if(!Array.isArray(actual)||actual.length!==1)throw Error('Invalid response from runner.');
        results.push({ok:Applets.matches(target,input,actual[0],expected),actual:actual[0]});
      }finally{runner.close()}
    }
    return results;
  }
  const wrong=ref(''),proposal=ref(null);
  async function generate(){
    const e=editor.value,target=e.target,seed=Number(e.seed??42),refText=source.value;
    if(!Number.isSafeInteger(seed))throw Error('Use an integer seed.');
    const variant=wrong.value||refText.replace(/===|!==|<=|>=|[+*]/,op=>({'===':'!==','!==':'===','<=':'<','>=':'>','+':'-','*':'+'})[op]);
    if(variant===refText)throw Error('Supply a different wrong variant to compare.');
    let state=seed>>>0;
    const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)%201)-100;
    const sequence=Array.isArray(readFunction(e.draft).examples[0][0]);
    const inputs=sequence?[[],[0],[-1,1],...Array.from({length:6},()=>Array.from({length:5},random))]:
      [0,-1,1,100,-100,...Array.from({length:7},random)];
    proposal.value=null;
    const snapshot=JSON.stringify(e);
    controller=new AbortController();
    async function differs(x){
      const [{actual:y}]=await evaluate(target,refText,[[x,null]],controller.signal);
      const [{actual,ok}]=await evaluate(target,variant,[[x,y]],controller.signal);
      return ok?null:{x,y,actual,seed,variant};
    }
    try{
      for(const input of inputs){
        let best=await differs(input);
        if(!best)continue;
        if(sequence){
          for(let i=input.length-1;i>=0;i--)best=await differs(best.x.filter((_,j)=>j!==i))||best;
        }else{
          while(Math.abs(best.x)>1){
            const smaller=await differs(Math.trunc(best.x/2));
            if(!smaller)break;
            best=smaller;
          }
        }
        if(snapshot===JSON.stringify(editor.value))proposal.value=best;
        return;
      }
      notice.value='No difference found for seed '+seed+'.';
    }finally{controller=null}
  }
  function acceptExample(){
    const {x,y}=proposal.value,d=editor.value.draft,spec=readFunction(d);
    if(spec.examples.some(([k])=>Applets.equal(k,x)))throw Error('This input already has an example.');
    spec.examples.push([x,y]);
    editor.value.draft=functionDraft(spec,d.workflow,d.json);
  }
  Vue.watch([wrong,source],()=>proposal.value=null);
  async function verifyPublic(){
    report.value=[];
    const b=await api('bench-pack',{action:'validate',bench:manifest()});
    const pairs=b.spec.examples;
    if(pairs.length>64)throw Error('Validate up to 64 examples at once.');
    controller=new AbortController();
    const evidence=[];
    try{
      for(const [label,text] of [['Reference',source.value],['Wrong variant',wrong.value]]){
        if(!text.trim())continue;
        const rows=await evaluate(b.target,text,pairs,controller.signal);
        const hits=rows.filter(r=>r.ok).length;
        evidence.push({ok:label==='Reference'?hits===rows.length:hits<rows.length,
          text:label+' · '+hits+' of '+rows.length+' passed'+(label==='Wrong variant'&&hits===rows.length?' · Add a case that exposes this mistake.':'')});
        if(label==='Reference')rows.forEach((r,i)=>{
          if(!r.ok)evidence.push({ok:false,text:Applets.mismatch(pairs[i][0],pairs[i][1],r.actual,i+1)});
        });
      }
      if(!wrong.value.trim())evidence.push({ok:false,text:'Add a plausible wrong version to test whether the examples can catch it.'});
      if(pairs.length===1)evidence.push({ok:false,text:'One example gives weak coverage. Add a boundary case.'});
      if(JSON.stringify(b)===JSON.stringify(manifest()))report.value=evidence;
    }finally{controller=null}
  }
  async function checkPrivate(){
    const revision=source.value,target=editor.value.target,fixtures=held.value;
    grade.value='';
    controller=new AbortController();
    try{
      const rows=await evaluate(target,revision,fixtures,controller.signal);
      if(revision===source.value&&fixtures===held.value&&target===editor.value.target)
        grade.value=rows.filter(r=>r.ok).length+' of '+rows.length+' private checks passed.';
    }catch(e){throw Error(controller.signal.aborted?'Stopped.':'Private grading failed. Check the function signature and runtime.')}
    finally{controller=null}
  }
  const candidates=ref([]),scoreboard=ref([]);
  async function loadCandidates(){
    const {items}=await api('projects');
    candidates.value=items.filter(p=>p.runtime?.target===editor.value.target);
    if(!candidates.value.length)throw Error('No matching saved function projects.');
  }
  async function score(name){
    const b=await api('bench-pack',{action:'validate',bench:manifest()});
    const project=await api('project',{name});
    const file=Applets.templates[b.target].entry;
    const submission=project.files[file];
    if(typeof submission!=='string'||project.runtime.target!==b.target)throw Error('Choose a compatible project.');
    controller=new AbortController();
    try{
      const rows=await evaluate(b.target,submission,b.spec.examples,controller.signal);
      const count=rows.filter(r=>r.ok).length;
      if(JSON.stringify(b)===JSON.stringify(manifest()))scoreboard.value=[
        ...scoreboard.value.filter(row=>row.name!==name),
        {name,text:name+' · '+(project.lastModel?.id||'Unknown model')+' · '+count+'/'+rows.length+' passed · '+project.version.slice(0,8)}];
    }finally{controller=null}
  }
  function evaluationPanel(e){
    return h('section',[
      h('h2','Check a submission'),
      button('Compare saved projects',()=>act(loadCandidates),busy.value,'usa-button--outline'),
      ...candidates.value.map(p=>button('Grade '+p.name,()=>act(()=>score(p.name)),busy.value,'usa-button--unstyled')),
      ...scoreboard.value.map(row=>h('p',row.text)),
      h('p','Only the browser runs this function. Private examples stay in this tab and are omitted from exports, prompts and project files. Each case starts fresh.'),
      h('label',['Submission source',formControl('textarea',{rows:4,value:source.value,disabled:busy.value,
        placeholder:e.target==='markdown'?'# Guide':e.target==='schema'?'{"type":"integer"}':e.target==='lua'?'function main(n) return n*2 end':e.target==='sql'?'SELECT SUM(amount) AS total FROM sales':e.target==='typescript'?'function main(n: number) {return n * 2}':e.target==='web'?'function main(n) { return n * 2 }':'def main(n): return n * 2',
        onInput:ev=>{source.value=ev.target.value;grade.value='';report.value=[]}})]),
      h('label',['Plausible wrong variant',formControl('textarea',{rows:2,value:wrong.value,disabled:busy.value,
        onInput:ev=>{wrong.value=ev.target.value;report.value=[]}})]),
      ['web','typescript'].includes(e.target)?h('div',[
        h('p','Compare integer or integer-list inputs against the submission. Leave the wrong variant empty to mutate one operator automatically. Check the proposed output before accepting.'),
        h('label',['Example seed',formControl('input',{type:'number',value:e.seed??42,onInput:event=>e.seed=event.target.value})]),
        button('Find counterexample',()=>act(generate),busy.value||!source.value.trim(),'usa-button--outline'),
        proposal.value?h('div',[h('pre',JSON.stringify(proposal.value,null,2)),
          button('Add proposed example',()=>act(acceptExample),busy.value)]):null
      ]):null,
      button('Validate bench',()=>act(verifyPublic),busy.value||!source.value.trim()),
      ...report.value.map(r=>feedback(r.text,r.ok?'success':'warning')),
      h('label',['Private checks · JSON pairs',formControl('input',{key:e.id+e.target,type:'file',accept:'.json',disabled:busy.value,onChange:ev=>act(()=>privatePack(ev))})]),
      button('Run private checks',()=>act(checkPrivate),busy.value||!held.value.length||!source.value.trim()),
      busy.value?button('Stop checks',()=>controller?.abort()):null,
      h('p',{role:'status'},grade.value||held.value.length+' private cases loaded')
    ]);
  }
  const fresh=()=>({id:crypto.randomUUID(),revision:1,name:'',target:'web',draft:functionDraft({prompt:'Double the supplied number.',examples:[[2,4],[-1,-2]]})});
  const editor=ref(fresh()),error=ref(''),notice=ref(''),busy=ref(false);
  const savedDrafts=ref([]),activeDraft=ref(0);
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(data?.drafts)){savedDrafts.value=data.drafts;activeDraft.value=data.active}
    const saved=savedDrafts.value[activeDraft.value]||data;
    if(saved?.draft&&Array.isArray(saved.draft.rows))editor.value=saved;
  }catch{error.value='Could not restore the local draft.'}
  Vue.watch(editor,()=>{
    proposal.value=null;notice.value='';report.value=[];difference.value='';scoreboard.value=[];candidates.value=[];
    try{
      savedDrafts.value[activeDraft.value]=editor.value;
      localStorage.setItem(key,JSON.stringify({drafts:savedDrafts.value,active:activeDraft.value}));
    }
    catch{error.value='Draft storage is unavailable. Export your bench before leaving.'}
  },{deep:true});
  Vue.watch(()=>[activeDraft.value,editor.value.target],()=>{
    controller?.abort();held.value=[];source.value='';wrong.value='';grade.value='';report.value=[];
  });
  function addDraft(next){
    savedDrafts.value[activeDraft.value]=editor.value;
    activeDraft.value=savedDrafts.value.length;
    editor.value=next;
    error.value='';
  }
  function manifest(){
    const {target,draft,name}=editor.value;
    const spec=target==='site'?{prompt:draft.prompt,examples:JSON.parse(editor.value.actions||'[]')}:readFunction(draft);
    editor.value.id??=crypto.randomUUID();
    return {format:'spud-bench',version:1,id:editor.value.id,revision:editor.value.revision||1,name,target,spec};
  }
  async function act(fn){
    if(busy.value)return;
    busy.value=true;error.value=notice.value='';
    try{await fn()}catch(e){error.value=e.message}finally{busy.value=false}
  }
  async function load(event){
    const input=event.target,file=input.files[0];
    input.value='';
    if(!file)return;
    if(file.size>65536)throw Error('Use a bench under 64 KiB.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    const toml=/\.toml$/i.test(file.name);
    const b=await api('bench-pack',toml?{action:'toml',bench:new TextDecoder().decode(bytes)}:bytes[0]===80&&bytes[1]===75?
      {action:'unpack',zip:btoa(String.fromCharCode(...bytes))}:
      {action:'validate',bench:JSON.parse(new TextDecoder().decode(bytes))});
    addDraft({id:b.id,revision:b.revision,name:b.name,target:b.target,...(b.target==='site'?{actions:JSON.stringify(b.spec.examples),draft:functionDraft({prompt:b.spec.prompt,examples:[[2,4]]})}:{draft:functionDraft(b.spec)})});
    await nextTick();
    notice.value=toml?'Converted public equality examples to main(data). Hidden tests and command settings were excluded.':'Loaded public bench.';
  }
  const versions=ref([]),difference=ref('');
  async function updateVersions(){
    const id=editor.value.id;
    versions.value=[];difference.value='';
    if(!id)return;
    const list=await api('bench-pack',{action:'versions',id});
    if(editor.value.id===id)versions.value=list;
  }
  onMounted(()=>act(updateVersions));
  Vue.watch(()=>editor.value.id,()=>updateVersions().catch(e=>error.value=e.message));
  async function publish(){
    const b=await api('bench-pack',{action:'publish',bench:manifest()});
    editor.value.revision=b.revision;
    await updateVersions();
    notice.value='Published version '+b.revision+' to the local library.';
    return b;
  }
  async function compare(revision){
    const current=manifest(),old=await api('bench-pack',{action:'read',id:current.id,revision});
    difference.value=['name','target','spec'].filter(k=>!Applets.equal(old[k],current[k]))
      .map(k=>k+' in version '+revision+'\n'+JSON.stringify(old[k],null,2)+'\nDraft\n'+JSON.stringify(current[k],null,2)).join('\n')||'This draft matches version '+revision+'.';
  }
  async function create(){
    const b=await publish();
    await api('switch',{id:'applet-'+b.target,name:b.name.trim(),benchVersion:{id:b.id,revision:b.revision},...(b.target==='site'?{siteBench:b}:{spec:b.spec}),workflow:editor.value.draft.workflow});
    await refreshContext();go('workspace');
  }
  return ()=>{
    const e=editor.value;
    return panel('Bench Studio',[
      h('p','Describe a function and show what it should return. Your project gets its own copy of these examples. Draft changes stay in this browser at this address.'),
      toolPanel('',[
        savedDrafts.value.length?choice('Draft',String(activeDraft.value),savedDrafts.value.map((d,i)=>[String(i),(i+1)+' · '+(d.name||'Untitled')]),v=>{activeDraft.value=+v;editor.value=savedDrafts.value[+v];error.value=''}):null,
        button('New bench',()=>addDraft(fresh()),busy.value,'usa-button--outline'),
        button('Duplicate',()=>addDraft({...JSON.parse(JSON.stringify(e)),id:crypto.randomUUID(),revision:1,name:(e.name||'Bench')+' copy'}),busy.value,'usa-button--outline'),
        h('label',['Import bench',formControl('input',{type:'file',accept:'.json,.zip,.toml',disabled:busy.value,onChange:ev=>act(()=>load(ev))})]),
        button('Export bench',()=>act(async()=>downloadArtifact('bench.json',JSON.stringify(await api('bench-pack',{action:'validate',bench:manifest()}),null,2),'application/json')),busy.value,'usa-button--outline'),
        button('Export ZIP',()=>act(async()=>{
          const {zip}=await api('bench-pack',{action:'pack',bench:manifest()});
          downloadArtifact('bench.zip',Uint8Array.from(atob(zip),c=>c.charCodeAt(0)),'application/zip');
        }),busy.value,'usa-button--outline')
      ]),
      h('label',['Project name',formControl('input',{value:e.name,maxlength:60,onInput:ev=>e.name=ev.target.value})]),
      choice('Language',e.target,[['web','JavaScript'],['typescript','TypeScript'],['sql','SQLite'],['lua','Lua'],['markdown','Markdown'],['schema','JSON Schema'],['python','Python · Pyodide'],['site','Interactive website']],value=>e.target=value),
      e.target==='site'?h('section',[
        h('label',['Website goal',formControl('textarea',{value:e.draft.prompt,onInput:ev=>e.draft.prompt=ev.target.value})]),
        h('label',['Interaction checks',formControl('textarea',{placeholder:'["add","!result=1"]',value:e.actions||'',onInput:ev=>e.actions=ev.target.value})]),
        h('p','Enter a JSON list of actions. For example, ["add","!result=1"] clicks the button with ID add and checks the result.'),
      ]):functionFields(e.draft,e.target,context.value.extras),
      h('label',['Load public fixture file',formControl('input',{type:'file',accept:'.json',onChange:ev=>act(async()=>{
        const file=ev.target.files[0];ev.target.value='';
        if(!file)return;
        if(file.size>16384)throw Error('Use a JSON fixture under 16 KiB.');
        const examples=JSON.parse(await file.text());
        const b=await api('bench-pack',{action:'validate',bench:{format:'spud-bench',version:1,target:e.target,spec:{prompt:e.draft.prompt,examples}}});
        if(e.target==='site')e.actions=JSON.stringify(b.spec.examples);
        else e.draft=functionDraft(b.spec,e.draft.workflow);
      })})]),
      feedback(error.value),notice.value?h('p',{role:'status'},notice.value):null,
      button('Publish locally',()=>act(publish),busy.value,'usa-button--outline'),
      versions.value.length?choice('Compare draft with','',[['','Select published version'],...versions.value.map(n=>[String(n),'Version '+n])],v=>{if(v)act(()=>compare(+v))}):null,
      difference.value?h('pre',difference.value):null,
      button('Open in new project',()=>act(create),busy.value||!e.name.trim()),
      link('bench','Benchmark history'),
      e.target!=='site'?evaluationPanel(e):null
    ]);
  };
}};
