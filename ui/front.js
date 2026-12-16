'use strict';
const records=window.datasetSpud.runs;
const groups=[
  ['baseline','Kiosk blog','Baseline','Agent with tools'],
  ['kiosk','Kiosk blog','Guided','Public checks and recovery'],
  ['dating','Second Date','Guided','Python terminal game']
];
pages.home=()=>panel('Small projects on local hardware',[
  h('div',{class:'lead'},[
    h('section',[
      h('h2','Watch a coding agent at work'),
      h('p','Follow a real run, inspect failed edits and compare tool choices across ten models. Or create a sample project and edit its files in this browser.'),
      button('Try demo models',()=>go('models')),button('Explore benchmark runs',()=>go('bench')),button('Create a project',()=>go('projects'),false,'usa-button--outline')
    ]),
    h('aside',[h('h2','About this demo'),h('p','No account or server required. The recorded runs used OpenRouter. Your samples stay in this browser. Live Docker checks and hardware benchmarks require the installed app.'),
      h('p',[h('a',{href:'./docs/'},'Read the guide')]),h('a',{href:'https://github.com/matthewdeanmartin/spudcode'},'Installation and source')])
  ]),
  h('h2','Recorded experiments'),
  h('p','Each of 10 models gets one attempt at 9 acceptance checks. Missing submissions count as zero. A turn limit can end a run even when all checks pass.'),
  h('div',{class:'scores'},groups.map(([group,task,mode,note])=>{
    const rows=records.filter(r=>r.id.startsWith(group+'-'));
    return h('section',[h('b',task+' · '+mode),h('strong',rows.reduce((sum,r)=>sum+(r.score||0),0)+' / 90'),h('b','Acceptance checks passed'),h('p',note),
      h('p',rows.filter(r=>r.score===9).length+' perfect scores'),
      h('p',rows.filter(r=>r.score!=null).length+' submissions · '+rows.filter(r=>r.stopReason==='turn_budget').length+' turn limits')]);
  })),
  h('p','One attempt per model and condition. Missing submissions earn no points. The blog score measures the store only.'),
  h('details',{class:'credit'},[h('summary','Demo data and privacy'),h('p','Use fictional examples. Reset removes only SpudCode demo projects on this browser.'),button('Reset demo projects',()=>{if(confirm('Remove all demo projects from this browser?'))api('reset')})])
]);
pages.workspace={setup(){
  const state=ref({}),template=ref(null);
  onMounted(async()=>{state.value=await api('state');template.value=window.datasetSpud.templates.find(t=>t.id===state.value.template)});
  return ()=>panel(state.value.name||'Workspace',[
    template.value?h('section',[
      h('h2',template.value.title),h('p',template.value.guide),
      h('p',state.value.persistent?'Saved in this browser only.':'Temporary tab memory.'),
      button('Browse files',()=>go('files')),button('Open projects',()=>go('projects'),false,'usa-button--outline'),
      h('h2','Checks in the installed app'),h('pre',template.value.syntax),h('pre',template.value.command||'Compare SQLite result rows')
    ]):h('div',[h('p','Start with one of eight project types.'),button('Choose a template',()=>go('projects'))])
  ]);
}};
pages.models={setup(){
  const status=ref('Check availability to get started.'),text=ref(''),answer=ref(''),busy=ref(false),available=ref(false);
  let controller;
  async function check(){
    try{
      const a=window.LanguageModel?await LanguageModel.availability():'unavailable';
      available.value=a!=='unavailable';
      status.value=available.value?'On-device model · '+a:'On-device inference is unavailable here. All recorded benchmarks still work.';
    }catch(e){status.value=e.message}
  }
  async function ask(){
    busy.value=true;controller=new AbortController();const signal=controller.signal;
    let session;
    try{
      status.value='Preparing browser model…';
      session=await LanguageModel.create({signal,monitor:m=>m.addEventListener('downloadprogress',e=>status.value='Downloading · '+Math.round(e.loaded*100)+'%')});
      answer.value=await session.prompt(text.value,{signal});status.value='Completed on this device.';
    }catch(e){status.value=e.message}finally{session?.destroy();busy.value=false}
  }
  onUnmounted(()=>controller?.abort());
  return ()=>panel('On-device model',[
    h('p','Optional Chrome Prompt API experiment. This may download Gemini Nano and use CPU or GPU resources. Only the text you enter is sent to the browser model. No file access or execution.'),
    button('Check availability',check,busy.value),h('p',{role:'status'},status.value),
    available.value?h('div',{class:'source'},[
      h('textarea',{rows:5,'aria-label':'Prompt',value:text.value,onInput:e=>text.value=e.target.value}),
      busy.value?button('Cancel',()=>controller.abort()):button('Allow download and run locally',ask,!text.value.trim()),h('pre',answer.value)
    ]):null,link('bench','Browse recorded benchmarks')
  ]);
}};
pages.models=demoModels(pages.models);
mount();
