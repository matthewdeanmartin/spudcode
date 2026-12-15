'use strict';
function dropdown(label,field,items){
  return h('label',[label,h('select',{class:'usa-select',value:field.value,onChange:e=>field.value=e.target.value},
    items.map(([id,title])=>h('option',{value:id},title)))]);
}
const challenge=id=>id==='kiosk'?'Kiosk blog':'Second Date';
const scoreText=r=>r.score==null?'—':r.score+'/9';
pages.bench={setup(){
  const runs=ref([]),current=ref(null),ids=ref([]),model=ref(''),app=ref('kiosk'),strategy=ref('guided'),seconds=ref(766),error=ref(''),busy=ref(false);
  let timer,closed=false;
  async function act(fn){error.value='';try{await fn()}catch(e){error.value=e.message}}
  async function view(id){current.value=await api('benchmark',{id})}
  async function update(){
    const data=await api('runs');
    runs.value=data.rows;busy.value=data.busy;
    if(current.value?.status==='running')await view(current.value.id);
    if(!current.value&&runs.value.length)await view(runs.value[0].id);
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
        h('section',[h('h2','Runs'),!runs.value.length?h('p','No runs yet.'):null,
          ...runs.value.map(item=>button(challenge(item.app)+' · '+scoreText(item)+' · '+item.model.split(/[\\/]/).at(-1)+' · '+item.mode,()=>act(()=>view(item.id)),false,'usa-button--unstyled runItem '+(r?.id===item.id?'selected':'')))]),
        r?h('section',{class:'inspect'},[
          h('h2',challenge(r.app)+' · '+scoreText(r)),
          h('strong',r.model),
          h('p',[r.mode,r.status,r.stopReason,r.elapsedMs?Math.round(r.elapsedMs/1000)+'s':null].filter(Boolean).join(' · ')),
          h('p',r.app==='kiosk'?'Score measures store behavior. Browser UI unverified.':'Nine terminal transcripts.'),
          window.replay?h(window.replay,{run:r,key:r.id}):h('pre',r.events.map(e=>[e.kind,e.name,e.target,e.text].filter(Boolean).join(' ')).join('\n'))
        ]):null
      ])
    ]);
  };
}};
