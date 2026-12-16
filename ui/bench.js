'use strict';
function dropdown(label,field,items){
  return h('label',[label,h('select',{class:'usa-select',value:field.value,onChange:e=>field.value=e.target.value},
    items.map(([id,title])=>h('option',{value:id},title)))]);
}
const challenge=id=>id==='kiosk'?'Kiosk blog':'Second Date';
const scoreText=r=>r.score==null?'—':r.score+'/9';
pages.bench={setup(){
  const peer=ref(null),filter=ref('');
  const runs=ref([]),current=ref(null),ids=ref([]),model=ref(''),app=ref('kiosk'),strategy=ref('guided'),seconds=ref(766),error=ref(''),busy=ref(false);
  let timer,closed=false;
  async function act(fn){error.value='';try{await fn()}catch(e){error.value=e.message}}
  async function view(id){if(current.value?.id!==id)peer.value=null;current.value=await api('benchmark',{id})}
  async function update(){
    const data=await api('runs');
    runs.value=data.rows;busy.value=data.busy;
    if(current.value?.status==='running')await view(current.value.id);
    if(!current.value&&runs.value.length)await view((runs.value.find(r=>r.status==='running')||runs.value.find(r=>r.app==='kiosk'&&r.mode==='guided'&&r.model==='qwen/qwen3-14b')||runs.value[0]).id);
  }
  async function poll(){
    await act(update);
    if(!closed&&busy.value)timer=setTimeout(poll,1250);
  }
  onMounted(()=>{
    poll();
    if(!demoSite)api('models').then(v=>{ids.value=v.ids;model.value=v.ids[0]||''}).catch(()=>{});
  });
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  function start(){
    act(async()=>{
      const r=await api('start-bench',{model:model.value,app:app.value,mode:strategy.value,seconds:Number(seconds.value)});
      await view(r.id);clearTimeout(timer);await poll();
    });
  }
  return ()=>{
    const r=current.value;
    const visible=runs.value.filter(item=>[item.app,challenge(item.app),item.model,item.mode,item.stopReason].join(' ').toLowerCase().includes(filter.value.toLowerCase()));
    const pair=r?.tag&&runs.value.find(item=>item.tag&&item.app===r.app&&item.model===r.model&&item.mode===(r.mode==='Neutral'?'Greeting':'Neutral'));
    return panel('Benchmarks',[
      demoSite?null:h('details',{class:'chooser',open:true},[
        h('summary','Run on this machine'),
        h('p','Uses a fresh Docker project and your local model. Your open files are excluded. Run logs include code and tool arguments.'),
        h('div',{class:'columns'},[
          dropdown('Model',model,ids.value.map(id=>[id,id.split(/[\\/]/).at(-1)])),
          dropdown('Challenge',app,[['kiosk','Kiosk blog'],['dating','Second Date']]),
          dropdown('Strategy',strategy,[['agent','Agent tools only'],['guided','Guided checks'],['template','Guided with starter']])
        ]),
        h('label',['Session limit in seconds ',h('input',{type:'number',min:1,max:766,value:seconds.value,onInput:e=>seconds.value=e.target.value})]),
        busy.value?button('Stop benchmark',()=>act(()=>api('stop-bench')),false,'usa-button--secondary'):button('Start benchmark',start,!model.value),
        !model.value?h('p','Connect a local model server to start a run.'):null
      ]),
      error.value?h('p',{class:'error'},error.value):null,
      h('div',{class:'runGrid'},[
        h('section',[h('div',{class:'filterRuns'},[h('h2','Runs · '+visible.length),
          h('input',{type:'search','aria-label':'Filter runs',placeholder:'Model, challenge or strategy',value:filter.value,onInput:e=>filter.value=e.target.value})]),!visible.length?h('p',runs.value.length?'No matching runs.':'No runs yet.'):null,
          ...visible.map(item=>button(challenge(item.app)+' · '+scoreText(item)+' · '+item.model.split(/[\\/]/).at(-1)+' · '+item.mode,()=>act(()=>view(item.id)),false,'usa-button--unstyled runItem '+(r?.id===item.id?'selected':'')))]),
        r?h('section',{class:'inspect'},[
          h('h2',challenge(r.app)+' · '+scoreText(r)),
          h('strong',r.model),
          h('p',[r.mode,r.status,r.stopReason,r.elapsedMs?Math.round(r.elapsedMs/1000)+'s':null].filter(Boolean).join(' · ')),
          h('p',r.app==='kiosk'?'Score measures store behavior. Browser UI unverified.':'Nine terminal transcripts.'),
          r.providerError?h('p',{class:'error'},'Provider error during this session. Any saved submission was still graded.'):null,
          pair?button('Compare '+pair.mode.toLowerCase()+' starter',()=>act(async()=>{peer.value=await api('benchmark',{id:pair.id})})):null,
          h('label',['Compare with',h('select',{class:'usa-select',value:peer.value?.id||'',onChange:e=>act(async()=>{peer.value=e.target.value?await api('benchmark',{id:e.target.value}):null})},[
            h('option',{value:''},'Choose another run'),...runs.value.filter(x=>x.app===r.app&&x.id!==r.id).map(x=>h('option',{value:x.id},x.model+' · '+x.mode+' · '+scoreText(x)))
          ])]),
          window.replay?h(window.replay,{run:r,key:r.id,peer:peer.value}):h('pre',r.events.map(e=>[e.kind,e.name,e.target,e.text].filter(Boolean).join(' ')).join('\n'))
        ]):null
      ])
    ]);
  };
}};
