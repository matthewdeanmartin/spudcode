'use strict';
// Provider discovery is read-only. Workspace and benchmark selection are separate.
const localServices={ollama:'http://127.0.0.1:11434/v1',llama:'http://127.0.0.1:8080/v1'};
function providerChoices(){
  return [['local','Configured local server'],['ollama','Ollama'],['llama','llama.cpp'],['openrouter','OpenRouter']];
}
function connectionKey(c){
  return c?.provider==='openrouter'?'openrouter':Object.keys(localServices).find(k=>localServices[k]===c?.endpoint)||'local';
}
function providerInput(key,endpoint){
  return key==='openrouter'?{provider:key}:{provider:'local',endpoint:localServices[key]||endpoint};
}
const ProviderPicker={props:['state','disabled','value','mode','editingMode'],emits:['choice','pending','confirmed'],setup(props,{emit}){
  const workspace=props.mode==='workspace',configuration=props.mode==='settings';
  const initial=props.value||(workspace&&(props.state.override||props.state.projectPreference))||props.state;
  const key=ref(connectionKey(initial)),endpoint=ref(initial.provider==='openrouter'?props.state.localEndpoint:initial.endpoint||props.state.localEndpoint);
  const model=ref(initial.id||initial.model||''),ids=ref([]),error=ref(''),loading=ref(false),filter=ref('');
  const granite=ref(props.state.router?.graniteTps),saved=ref(''),tested=ref(false);
  const picks=ref([]),memory=new Map(),modelField=ref(null);
  let ticket=0;
  const input=()=>({...providerInput(key.value,endpoint.value),id:model.value});
  const active=()=>props.state.provider===input().provider&&(key.value==='openrouter'||props.state.endpoint===input().endpoint)&&props.state.model===model.value;
  const localKey=()=>input().endpoint||key.value;
  function update(){
    if(workspace)emit('pending',!active());
    else emit('choice',model.value&&tested.value?input():null);
  }
  async function discover(preferred){
    const token=++ticket;
    loading.value=true;error.value=saved.value=filter.value='';ids.value=[];picks.value=[];tested.value=false;
    model.value=preferred||'';update();
    try{
      const auto=workspace&&key.value!=='openrouter'&&preferred==='Auto'&&active();
      const r=auto?await api('models'):await api('provider-models',{...providerInput(key.value,endpoint.value),editingMode:configuration?'whole-files':props.editingMode});
      if(token!==ticket)return;
      ids.value=r.ids;
      picks.value=r.picks||[];
      const previous=memory.get(localKey())||r.preferred;
      model.value=preferred&&preferred!=='Auto'?preferred:r.ids.includes(previous)?previous:r.ids[0]||'';
      if(!r.ids.length)throw Error('No models available. Load a model and retry.');
      if(!r.ids.includes(model.value))throw Error('The saved model is unavailable. Choose another model.');
      tested.value=true;
      if(auto&&r.ids.length===1)emit('confirmed');
    }catch(e){if(token===ticket){error.value=e.message;if(!workspace)model.value=''}}
    finally{if(token===ticket){loading.value=false;update()}}
  }
  function changeProvider(next){
    if(model.value&&ids.value.includes(model.value))memory.set(localKey(),model.value);
    key.value=next;
    if(next==='local')endpoint.value=props.state.localEndpoint;
    discover();
  }
  async function apply(reset=false){
    const s=props.state;
    loading.value=true;error.value=saved.value='';
    if(workspace)emit('pending',true);
    try{
      const result=await api('provider',{...input(),discovery:configuration?'text':undefined,graniteTps:configuration&&key.value==='openrouter'?Number(granite.value):undefined,
        ...(workspace?{name:s.name,active:s.active,tempId:s.tempId,reset}:{})});
      ids.value=result.ids;
      await refreshContext();
      if(workspace)emit('pending',false);
      if(configuration)saved.value='Provider connected. The workspace can now use '+model.value+'.';
      emit('confirmed',context.value);
    }catch(e){error.value=e.message;if(workspace)update()}
    finally{loading.value=false}
  }
  function choose(id){
    model.value=id;saved.value=error.value='';
    tested.value=ids.value.includes(id);
    memory.set(localKey(),id);update();
    if(workspace&&tested.value&&props.state.provider===input().provider&&props.state.endpoint===input().endpoint&&key.value!=='openrouter')apply();
  }
  onMounted(async()=>{
    await discover(model.value);
    if(configuration&&props.value){
      await Vue.nextTick();
      modelField.value?.focus();
    }
  });
  onUnmounted(()=>ticket++);
  return ()=>{
    const cloud=key.value==='openrouter',s=props.state,locked=props.disabled||loading.value;
    const choices=ids.value.filter(id=>!filter.value||id.toLowerCase().includes(filter.value.toLowerCase()));
    const dirty=workspace&&!active();
    const preference=s.override||s.projectPreference,offered=preference&&preference.id===model.value&&
      preference.provider===input().provider&&preference.endpoint===input().endpoint;
    const label=workspace?'Workspace model':'Model';
    return h('div',{class:['connection',{'inlineConnection':workspace}]},[
      h('label',['Provider ',formControl('select',{'aria-label':'Provider',value:key.value,disabled:locked,onChange:e=>changeProvider(e.target.value)},
        providerChoices().map(([value,title])=>h('option',{value},title)))]),
      configuration&&!cloud?h('label',['Endpoint ',formControl('input',{type:'url',value:input().endpoint,disabled:locked,onInput:e=>{
        key.value='local';endpoint.value=e.target.value;tested.value=false;ids.value=[];model.value='';saved.value='';
      }})]):null,
      configuration&&cloud?h('p',s.router?.ready?'OpenRouter key detected in '+s.router.source+'.':'Set OPENROUTER_API_KEY in .env or ../.env and restart SpudCode.'):null,
      configuration&&cloud?h('label',['Granite tokens per second for estimates ',formControl('input',{type:'number',min:0.01,step:0.01,value:granite.value,onInput:e=>granite.value=e.target.value})]):null,
      cloud&&picks.value.length?toolPanel('modelPicks',[
        h('strong','Recommended for websites'),
        ...picks.value.map(p=>h('span',[button(p.label,()=>{filter.value='';choose(p.id)},locked,'usa-button--unstyled'),p.reason]))
      ]):null,
      ids.value.length>20?h('label',['Filter ',formControl('input',{type:'search',placeholder:'Search models',value:filter.value,onInput:e=>filter.value=e.target.value})]):null,
      h('label',[label+' ',formControl('select',{ref:modelField,id:workspace?'model':undefined,'aria-label':label,value:model.value,disabled:locked||!ids.value.length,onChange:e=>choose(e.target.value)},
        [...new Set([model.value,...choices])].filter(Boolean).map(id=>h('option',{value:id,title:id},id)).concat(!model.value?h('option',{value:''},loading.value?'Looking up models…':'Choose model'):[]))]),
      configuration||error.value?button(error.value?'Retry':'Refresh models',()=>discover(),locked,'usa-button--unstyled'):null,
      configuration||dirty?button(configuration?'Connect provider':'Use model',()=>apply(),locked||!tested.value,'usa-button--outline'):null,
      dirty?button('Keep current',()=>{key.value=connectionKey(s);endpoint.value=s.localEndpoint;discover(s.model)},locked,'usa-button--unstyled'):null,
      workspace&&!dirty&&s.override&&s.projectPreference?button('Use project default',()=>{
        const p=s.projectPreference;key.value=connectionKey(p);endpoint.value=p.endpoint||s.localEndpoint;
        discover(p.id).then(()=>{if(tested.value)apply(true)});
      },locked,'usa-button--unstyled'):null,
      workspace?infoTip('How model selection works','Changing a model affects this running workspace. Named sessions remember their choice. A project preference is offered for new sessions.'):null,
      dirty&&offered?h('span',s.override?'Saved session choice':'Project preference'):null,
      workspace&&!cloud?link('settings/models','Download a model'):null,
      cloud?h('span',{class:'cloudNotice'},'OpenRouter sends prompts and tool results to external providers. Charges may apply.'):null,
      error.value?feedback([error.value,' ',configuration||workspace&&!cloud?null:link('settings/models','Provider settings')]):null,
      saved.value?h('span',{role:'status'},saved.value):null
    ]);
  };
}};
const ModelDownload={emits:['ready'],setup(_, {emit}){
  const data=ref(null),id=ref(''),method=ref(''),target=ref('file'),error=ref(''),pending=ref(false);
  let timer,closed=false;
  async function update(action){
    clearTimeout(timer);
    pending.value=true;
    error.value='';
    try{
      const result=await api('model-setup',{action,id:id.value,method:method.value,target:target.value});
      if(closed)return;
      const {tools:t,models,job}=result;
      if(!data.value||job?.busy){
        id.value=job?.id||models[0].id;
        method.value=job?.method||(t.hf||t.python?'hf':t.curl?'curl':t.powershell?'powershell':'');
        target.value=job?.target||'file';
      }
      data.value=result;
      if(job?.busy)timer=setTimeout(()=>update('status'),1500);
    }catch(e){error.value=e.message}
    finally{pending.value=false}
  }
  onMounted(()=>update('status'));
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  return ()=>{
    const {models=[],tools:t={},job}=data.value||{};
    const model=models.find(m=>m.id===id.value);
    const busy=!!job?.busy,disabled=busy||pending.value;
    const methods=[
      ...(t.hf||t.python?[['hf',t.hf?'Hugging Face CLI (hf)':'Install hf with Python and download']]:[]),
      ...(t.curl?[['curl','curl']]:[]),...(t.powershell?[['powershell','PowerShell']]:[])
    ];
    const targets=[['file','Save the GGUF only']];
    if(t.ollama&&model?.parts===1)targets.push(['ollama','Register with Ollama']);
    if(t.llama)targets.push(['llama','Start llama.cpp on port 8080']);
    return h('section',{class:'connection modelDownload'},[
      h('h2','Download a local model'),
      h('p','Choose by free RAM or VRAM. Downloads come from Hugging Face and stay on the computer running SpudCode.'),
      model?choice('Local model',id.value,models.map(m=>[m.id,m.name+' · '+(m.size/1e9).toFixed(2)+' GB']),v=>{
        id.value=v;
        if(target.value==='ollama'&&models.find(m=>m.id===v).parts>1)target.value='file';
      },{disabled}):null,
      model?h('p',[model.ram+' · Q4_K_M · ',h('a',{href:'https://huggingface.co/'+model.repo},'Model details'),
        model.parts>1?' · All '+model.parts+' parts required. Use llama.cpp for split weights.':'']):null,
      methods.length?choice('Download with',method.value,methods,v=>method.value=v,{disabled}):null,
      method.value==='hf'&&!t.hf?h('p','Installs huggingface_hub from PyPI in a private Python environment.'):null,
      data.value&&!methods.length?feedback('Install Python, curl or PowerShell and restart SpudCode.'):null,
      model?choice('After download',target.value,targets,v=>target.value=v,{disabled}):null,
      model&&(!t.llama||!t.ollama)?h('p','For more options, install '+[!t.ollama?'Ollama':'',!t.llama?'llama-server':''].filter(Boolean).join(' or ')+' on PATH and restart SpudCode.'):null,
      target.value==='ollama'?h('p','Starts Ollama if needed and creates or updates '+id.value+'. Allow space for a second copy.'):null,
      target.value==='llama'?h('p','Runs llama-server on 127.0.0.1 while SpudCode is open. Existing servers stay running.'):null,
      busy?button('Stop setup',()=>update('stop'),pending.value,'usa-button--outline'):
        model?button('Download and verify',()=>update('start'),disabled||!methods.length):null,
      job?h('div',{class:'downloadResult'},[
        h('strong',models.find(m=>m.id===job.id)?.name),
        feedback(job.error||job.message,job.error?'error':busy?'info':'success'),
        job.file?h('p',['Verified file ',h('code',job.file)]):null,
        job.ready?button('Select in provider settings',()=>emit('ready',job.ready),false,'usa-button--outline'):null
      ]):null,
      error.value?feedback([error.value,' ',button('Refresh setup',()=>update('status'),pending.value,'usa-button--unstyled')]):null
    ]);
  };
}};
pages.models={setup(){
  const selected=ref(null),selection=ref(0);
  return ()=>panel('Providers',[
    h('p','Choose a service to configure. Connecting changes the running workspace across tabs.'),
    context.value.provider?h(ProviderPicker,{key:selection.value,value:selected.value,state:context.value,mode:'settings'}):null,
    context.value.profiles?.canTune?link('settings/harness',context.value.profiles.recommendation?'Review recommended preset':'Tune this model'):null,
    !demoSite&&context.value.provider?h(ModelDownload,{onReady:v=>{
      selected.value=v;
      selection.value++;
    }}):null
  ]);
}};
