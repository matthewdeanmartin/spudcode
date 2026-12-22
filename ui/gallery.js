'use strict';
// Keep the picker independent of project preferences while browsing attempts.
let gallerySelection, galleryDefault;
const galleryMinimum=ref('all');
// Built-in tools share the gallery route. None of them needs a model.
const localTools={
  office:['Office tools','Try a built-in example or select your own files. No model or upload to a service is required.'],
  spreadsheet:['Excel and CSV','Filter, sort and summarize a worksheet locally. Use Export options to save the tool for offline use.'],
  reader:['Row reader','Read wide rows with pages of text in one cell. Use Export options to save a standalone copy for another computer.']
};
function galleryCard(item,attempts,generate,disabled){
  const best=attempts[0],perfect=attempts.filter(r=>r.score===item.total).length;
  return h('article',{class:'galleryCard',key:item.id},[
    item.thumbnail?h('img',{class:'galleryThumbnail',alt:'',src:item.thumbnail,loading:'lazy'}):null,
    h('span',{class:'galleryType'},item.sample?'CSV / Excel':'Interactive form'),
    h('h2',item.title),h('p',item.description),
    h('div',{class:'galleryEvidence'},best?[
      link('gallery/'+item.id+'/'+best.id,'Best '+best.score+'/'+item.total),
      ' · '+perfect+' of '+attempts.length+' perfect'
    ]:'No graded runs for this model'),
    h('div',{class:'recordRow'},[
      button('Generate app',()=>generate(item),disabled),
      link('gallery/'+item.id,'Try working example')
    ])
  ]);
}
function galleryResult(item,run,reference,showExample,stop,full,past,showBest){
  const {status,details,elapsedMs,model,provider}=run||{};
  const running=status==='running',checks=details?.checks||[];
  const failed=checks.filter(c=>!c.passed);
  // Files from the best save, kept when a later repair made things worse.
  const best=!running&&run?.best,using=best&&showBest.value;
  const artifact=showExample.value?reference:Artifact.benchmark(using?{...run,files:best.files}:run);
  const scored=Number.isFinite(run?.score)&&!run.providerError&&!run.noResponse;
  const elapsed=running?Date.now()-run.started:elapsedMs;
  const events=(run?.events||[]).map((e,i)=>e.seq==null?{...e,seq:i+1}:e);
  const last=events.at(-1);
  const action=last?.kind==='request'?'Running '+last.name:
    last?.kind==='input'?'Generating reply '+last.turn:
    last?.kind==='stop'?'Checking the app':events.length?'Building the app':'Starting model…';
  function jump(){
    const rows=document.querySelectorAll('.galleryActivity .event');
    const target=rows[rows.length-1];
    if(target){target.tabIndex=-1;target.focus({preventScroll:true})}
    target?.scrollIntoView({block:'center'});
  }
  return h('section',{class:'galleryResult'},[
    run?toolPanel('galleryRun',[
      h('strong',model+' · '+provider),
      Number.isFinite(elapsed)?h('span','Elapsed '+duration(Math.max(0,elapsed))):null,
      running?h('span',{role:'status'},action):
        scored?h('strong',run.score+'/'+item.total+' checks passed'):null,
      running?button('Stop generation',stop,false,'usa-button--outline'):link('bench/'+run.id,'Run details'),
      button(showExample.value?'Show my attempt':'Show working example',()=>showExample.value=!showExample.value,false,'usa-button--unstyled')
    ]):null,
    run&&!running&&!scored?feedback(status==='cancelled'?'Generation stopped.':
      run.noResponse?'The model returned no answer.':String(run.providerError||run.stopReason||'No grade available.'),status==='cancelled'?'info':'error'):null,
    run&&!running&&scored&&/timeout|deadline|time limit|token_limit/i.test(run.stopReason)?feedback((run.stopReason==='token_limit'?'Output token limit':'Time limit')+' reached. These checks cover the partial app.','warning'):null,
    failed.length?h('ul',{class:'galleryFailures'},failed.map(c=>h('li',c.name+' — '+(c.skipped?'Skipped':c.error||'Failed')))):null,
    run?progressStrip(events,{limit:run.tokenLimit,live:running?run.live:null,busy:running,past}):null,
    run?timingStrip(modelTiming(events),running):null,
    best&&!showExample.value?feedback(using?'Showing the best save, '+best.score+'/'+best.total+'. The recorded score is for the final files.':
      'An earlier save passed '+best.score+'/'+best.total+' checks'+(scored?', more than the final files.':'.'),'info'):null,
    best&&!showExample.value?button(using?'Show the final files':'Show the best save',()=>showBest.value=!showBest.value,false,'usa-button--outline'):null,
    artifact?h('div',[
      h('h2',showExample.value?'Working example · '+item.total+'/'+item.total+' checks passed':'Your app'),
      item.sample?h('p','Example data loads automatically. Choose or drop your own CSV or XLSX inside the app. Your file stays in the preview.'):
        h('p','Example result expected: '+item.example.result),
      h(ArtifactPanel,{key:showExample.value?'reference':run.id+(using?'-best':''),artifact,preview:true,gallery:item})
    ]):null,
    events.length?h('section',{class:'galleryActivity'},[
      h('div',{class:'recordRow'},[
        h('h2','Model activity'),density(full),
        button('Jump to latest',jump,false,'usa-button--unstyled')
      ]),
      h('div',{class:'log'},transcriptRows(events,full.value))
    ]):null
  ]);
}
if(!demoSite)pages.gallery={setup(){
  const entry=destination.value,items=ref([]),rows=ref([]),selected=ref(null);
  const connection=ref(null),error=ref(''),starting=ref(false),loaded=ref(false);
  const run=Vue.shallowRef(null),reference=Vue.shallowRef(null),example=ref(!entry.run);
  const full=ref(false),showBest=ref(false);
  let timer,closed=false;
  async function poll(){
    try{
      const result=await api('benchmark',{id:entry.run});
      if(closed)return;
      if(result.app!==entry.app||result.target&&result.target!=='site')throw Error('This run belongs to a different app.');
      // The -whole suffix records how the files arrived. The checks are the same.
      if(result.rubric&&result.rubric.replace(/-whole$/,'')!==selected.value.rubric)throw Error('This attempt used different checks. Open it in Benchmarks.');
      run.value=result;
      if(result.status==='running')timer=setTimeout(poll,1000);
      else {
        rows.value=[{...result,failed:!!(result.providerError||result.noResponse)},...rows.value.filter(r=>r.id!==entry.run)];
        await refreshContext();
      }
    }catch(e){error.value=e.message}
  }
  onMounted(async()=>{
    try{
      if(Object.hasOwn(localTools,entry.app||'')){
        reference.value=await api('gallery',{app:entry.app});
        return;
      }
      const data=await api('gallery');
      items.value=data.items;
      rows.value=data.rows;
      selected.value=data.items.find(item=>item.id===entry.app);
      if(entry.app&&!selected.value)throw Error('Unknown gallery app.');
      loaded.value=true;
      if(entry.run)poll();
      if(selected.value)reference.value=await api('gallery',{app:entry.app});
    }catch(e){error.value=e.message}
  });
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  async function generate(item){
    if(starting.value||!connection.value)return;
    starting.value=true;error.value='';
    const c=connection.value;
    try{
      const result=await api('start-bench',{...c,selected:c.id,model:c.id,app:item.id,
        mode:'applet',shell:'tools',editingMode:'auto',tokens:item.tokens,campaign:'App Gallery'});
      if(!closed)go('gallery/'+item.id+'/'+result.id);
    }catch(e){starting.value=false;error.value=e.message}
  }
  async function stop(){
    try{await api('stop-bench',{id:entry.run})}catch(e){error.value=e.message}
  }
  return ()=>{
    if(Object.hasOwn(localTools,entry.app||''))return panel(localTools[entry.app][0],[
      link('home','Home'),feedback(error.value),
      h('p',localTools[entry.app][1]),
      reference.value?h('div',{class:'galleryResult'},[h(ArtifactPanel,{artifact:reference.value,preview:true})]):null
    ]);
    const state=context.value,item=selected.value,c=connection.value;
    const defaults=JSON.stringify([state.provider,state.endpoint,state.model]);
    if(galleryDefault!==defaults){galleryDefault=defaults;gallerySelection=undefined}
    const running=run.value?.status==='running';
    const disabled=starting.value||!c||running||state.extras?.bench===false||!!state.benchmark;
    const attempts=items.value.map(app=>{
      const graded=rows.value.filter(r=>r.app===app.id&&r.provider===c?.provider&&r.model===c?.id&&
        r.status==='finished'&&!r.failed&&Number.isFinite(r.score)).sort((a,b)=>b.score-a.score||b.started-a.started);
      return {app,graded};
    });
    const history=item?rows.value.filter(r=>r.app===item.id&&r.status==='finished'&&Number.isFinite(r.score)&&!r.failed)
      .sort((a,b)=>b.started-a.started):[];
    const times=run.value?history.filter(r=>r.id!==run.value.id&&r.model===run.value.model&&r.provider===run.value.provider&&r.elapsedMs>0).map(r=>r.elapsedMs).sort((a,b)=>a-b):[];
    const typical=times.length?times[Math.floor(times.length/2)]:undefined;
    const min=galleryMinimum.value;
    const visible=attempts.filter(({app,graded})=>min==='all'||(min==='new'?!graded.length:
      graded.length&&graded[0].score>=(min==='perfect'?app.total:Number(min))));
    const total=Math.max(0,...items.value.map(a=>a.total));
    const busy=rows.value.find(r=>r.status==='running'&&r.id===state.benchmark);
    return panel(item?.title||'App Gallery',[
      entry.app?link('gallery','Back to Gallery'):h('p','Try a working example or have your model build the same app from scratch. Each attempt gets '+(items.value[0]?.tokens||16000).toLocaleString()+' output tokens, so slow computers get the same chance.'),
      !entry.app?link('gallery/office','Open local office tools'):null,
      feedback(error.value),
      state.extras?.bench===false?feedback('To generate apps, restart with npm run web. Working examples are available here.','warning'):null,
      state.benchmark&&!running?(busy?link('gallery/'+busy.app+'/'+busy.id,'View running app'):link('bench/'+state.benchmark,'View running benchmark')):null,
      toolPanel('galleryOptions',[
        state.provider?h(ProviderPicker,{state,value:gallerySelection,mode:'benchmark',editingMode:'tools',disabled:starting.value||running,
          onChoice:v=>{connection.value=v;if(v)gallerySelection=v}}):null,
        item?button(entry.run?'Generate again':'Generate app',()=>generate(item),disabled):
          choice('Minimum score',min,[['all','Show all apps'],['perfect','All checks passed'],
            ...Array.from({length:Math.max(0,total-1)},(_,i)=>[String(total-i-1),'At least '+(total-i-1)+'/'+total]),
            ['new','No graded runs']],v=>galleryMinimum.value=v)
      ]),
      history.length&&!running?choice('Previous attempts',example.value?'':entry.run||'',
        [['','Working example'],...history.map(r=>[r.id,r.model+' / '+r.provider+' / '+r.score+'/'+item.total+' / '+new Date(r.started).toLocaleString()])],
        id=>{if(!id||id===entry.run)example.value=!id;else go('gallery/'+item.id+'/'+id)},{class:'galleryHistory'}):null,
      !loaded.value?null:item?galleryResult(item,run.value,reference.value,example,stop,full,typical,showBest):h('div',[
        h('p',{class:'usa-hint'},'Best recorded score for this model and provider across local history. Settings and hardware may vary. Only matching grading versions count.'),
        h('p',{role:'status'},visible.length+' of '+items.value.length+' apps'),
        !visible.length?button('Show all apps',()=>galleryMinimum.value='all'):null,
        h('div',{class:'galleryGrid'},visible.map(({app,graded})=>galleryCard(app,graded,generate,disabled)))
      ])
    ]);
  };
}};
