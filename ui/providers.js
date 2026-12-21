'use strict';
// Provider discovery is read-only. Workspace and benchmark selection are separate.
const localServices={ollama:'http://127.0.0.1:11434/v1',llama:'http://127.0.0.1:8080/v1'};
function providerChoices(endpoint){
  return [['local','Configured local server'+(endpoint?' · '+endpoint:'')],['ollama','Ollama · 11434'],['llama','llama.cpp · 8080'],['openrouter','OpenRouter']];
}
function connectionKey(c){
  return c?.provider==='openrouter'?'openrouter':Object.keys(localServices).find(k=>localServices[k]===c?.endpoint)||'local';
}
function providerInput(key,endpoint){
  return key==='openrouter'?{provider:key}:{provider:'local',endpoint:localServices[key]||endpoint};
}
const ProviderPicker={props:['state','disabled','value','mode','editingMode','review'],emits:['choice','pending','confirmed','keep'],setup(props,{emit}){
  const workspace=props.mode==='workspace',configuration=props.mode==='settings';
  const initial=props.value||(workspace&&(props.state.override||props.state.projectPreference))||props.state;
  const key=ref(connectionKey(initial)),endpoint=ref(initial.provider==='openrouter'?props.state.localEndpoint:initial.endpoint||props.state.localEndpoint);
  const model=ref(initial.id||initial.model||''),ids=ref([]),error=ref(''),loading=ref(false),filter=ref('');
  const granite=ref(props.state.router?.graniteTps),saved=ref(''),tested=ref(false);
  const picks=ref([]),memory=new Map(),modelField=ref(null);
  const remember=ref(true);
  const diagnostic=ref(''),testing=ref(false);
  let abort;
  const storageKey=()=>JSON.stringify(['spud.readiness.v1',input().endpoint||key.value,model.value]);
  Vue.watch(()=>[model.value,key.value,endpoint.value],()=>{
    diagnostic.value='';
    try{diagnostic.value=localStorage.getItem(storageKey())||''}catch{}
  },{immediate:true});
  async function readiness(){
    const selection=input(),cloud=selection.provider==='openrouter';
    if(cloud&&!await SpudUI.decide({title:'Run a paid model check?',message:'Send three synthetic requests to '+selection.id+' through OpenRouter, up to 512 output tokens each. Charges apply. No project data is sent.',action:'Run paid check',destructive:false}))return;
    const controller=abort=new AbortController(),results=[],sample={'settings.json':'{}'};
    const keyForResult=storageKey();
    testing.value=true;error.value='';diagnostic.value='';
    const timer=setTimeout(()=>controller.abort(),120000);
    try{
      for(const [step,name] of ['Checking text','Writing a sample file','Trying a correction'].entries()){
        diagnostic.value=name+' · '+(step+1)+' of 3';
        const r=await request(prefix+'readiness',{...selection,step,approved:cloud},null,controller.signal);
        if(r.file)sample['settings.json']=r.file;
        try{r.title=JSON.parse(sample['settings.json']).title}catch{}
        results.push(r);
      }
      const [text,edit,fix]=results;
      const checks=[['Text',text.text],['Tool call',edit.called],['File edit',edit.title==='Orders'],['Correction',!!fix.file&&fix.title==='Orders (3)']];
      const all=checks.every(([,ok])=>ok),ms=results.reduce((n,r)=>n+r.ms,0);
      diagnostic.value=checks.map(([label,ok])=>label+' '+(ok?'passed':'failed')).join(' · ')+'. '+duration(ms)+
        (ms&&results.every(r=>Number.isFinite(r.tokens))?' · '+(1000*results.reduce((n,r)=>n+r.tokens,0)/ms).toFixed(1)+' tokens/s':'')+
        (cloud&&results.every(r=>Number.isFinite(r.cost))?' · $'+results.reduce((n,r)=>n+r.cost,0).toFixed(5):'')+
        '. '+(all?'Try Guided with file tools.':edit.called?'Use Guided with a small tool set and review each change.':'Try whole-file editing or a different model.');
      try{localStorage.setItem(keyForResult,diagnostic.value)}catch{}
    }catch(e){diagnostic.value='';error.value=controller.signal.aborted?'Model check stopped or timed out.':e.message}
    finally{clearTimeout(timer);testing.value=false}
  }
  const secret=ref(null),keepKey=ref(false),signIn=ref(''),limit=ref('1.00'),info=ref(null),accountMessage=ref(''),pendingKey=ref(false);
  let loginTimer,closed=false;
  async function account(action){
    clearTimeout(loginTimer);
    pendingKey.value=true;error.value=accountMessage.value='';
    try{
      const request={action,remember:keepKey.value,limit:Number(limit.value)};
      if(action==='save'){request.key=secret.value.value.trim();secret.value.value=''}
      const r=await api('credentials',request);
      if(closed)return;
      if(r.url)signIn.value=r.url;
      if(r.url||r.waiting){loginTimer=setTimeout(()=>account('finish'),1600);return}
      info.value=r.info;signIn.value='';
      await refreshContext();
      if(r.forgotten){
        ids.value=[];model.value='';tested.value=false;
        accountMessage.value='Disconnected. Keys in environment or .env files remain available on restart. Revoke unwanted keys at OpenRouter.';
      }else{
        accountMessage.value=r.warning||'Key verified. No inference request was sent.';
        if(key.value==='openrouter')await discover();
      }
    }catch(e){error.value=e.message;signIn.value='';info.value=null}
    finally{pendingKey.value=false}
  }
  function accountForm(s){
    if(s.router?.disabled)return feedback('OpenRouter is disabled in this environment.','info');
    const busy=pendingKey.value;
    return h('div',{class:'routerSetup'},[
      h('p',s.router?.ready?'Key detected in '+s.router.source+'.':'Use your OpenRouter account or paste a key.'),
      s.router?.source?.endsWith('.env')?feedback('This key comes from a plaintext file. Move it into your system keychain and remove the file entry.','warning'):null,
      h('label',{class:'rememberServer'},[formControl('input',{type:'checkbox',checked:keepKey.value,disabled:busy||!!signIn.value,onChange:e=>keepKey.value=e.target.checked}),' Save in the system keychain for future sessions']),
      h('label',['Requested key limit in USD ',formControl('input',{type:'number',min:.01,step:.01,value:limit.value,onInput:e=>limit.value=e.target.value})]),
      h('p',{class:'usa-hint'},'Applies to a new key only. Confirm the limit on OpenRouter. Existing keys keep their own limits.'),
      signIn.value?h('a',{href:signIn.value,target:'_blank',rel:'noopener noreferrer'},'Continue on OpenRouter in a new tab'):button('Sign in with OpenRouter',()=>account('login'),busy),
      h('label',['Existing API key ',formControl('input',{type:'password',ref:secret,autocomplete:'off',spellcheck:false})]),
      button(s.router?.ready?'Replace key':'Use API key',()=>account('save'),busy,'usa-button--outline'),
      s.router?.ready?button('Test connection',()=>account('verify'),busy,'usa-button--outline'):null,
      s.router?.ready?button('Forget credentials',async()=>{
        if(await SpudUI.decide({title:'Forget OpenRouter credentials?',message:'Remove the saved SpudCode key from this computer and disconnect this workspace.',action:'Forget credentials'}))await account('forget');
      },busy,'usa-button--unstyled'):null,
      h('a',{href:'https://openrouter.ai/settings/keys',target:'_blank',rel:'noopener noreferrer'},'Manage limits or revoke keys'),
      accountMessage.value?feedback(accountMessage.value,'info'):null,
      info.value?h('p','Key usage $'+info.value.usage.toFixed(4)+(info.value.limit==null?' · No per-key cap':' · Key limit $'+info.value.limit.toFixed(2))+
        (info.value.limit_remaining==null?'':' · $'+info.value.limit_remaining.toFixed(4)+' remaining on this key')):null
    ]);
  }
  let ticket=0;
  const input=()=>({...providerInput(key.value,endpoint.value),id:model.value});
  const active=()=>props.state.provider===input().provider&&(key.value==='openrouter'||props.state.endpoint===input().endpoint)&&props.state.model===model.value;
  const localKey=()=>input().endpoint||key.value;
  function update(){
    if(!workspace)emit('choice',model.value&&tested.value?input():null);
  }
  async function discover(preferred){
    const token=++ticket;
    loading.value=true;error.value=saved.value=filter.value='';ids.value=[];picks.value=[];tested.value=false;
    model.value=preferred||'';update();
    try{
      if(configuration&&key.value==='openrouter'&&!props.state.router?.ready)return;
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
      if(auto&&r.ids.length===1)await refreshContext();
    }catch(e){if(token===ticket){error.value=e.message;if(!workspace)model.value=''}}
    finally{if(token===ticket){loading.value=false;update()}}
  }
  function changeProvider(next){
    if(model.value&&ids.value.includes(model.value))memory.set(localKey(),model.value);
    clearTimeout(loginTimer);signIn.value='';
    key.value=next;
    if(next==='local')endpoint.value=props.state.localEndpoint;
    discover();
  }
  function apply(reset=false){
    const request=connect(reset);
    if(workspace)emit('pending',request);
  }
  async function connect(reset){
    const s=props.state;
    loading.value=true;error.value=saved.value='';
    try{
      const result=await api('provider',{...input(),remember:configuration&&remember.value,discovery:configuration?'text':undefined,graniteTps:configuration&&key.value==='openrouter'?Number(granite.value):undefined,
        ...(workspace?{name:s.name,active:s.active,tempId:s.tempId,reset}:{})});
      ids.value=result.ids;
      await refreshContext();
      if(configuration)saved.value='Provider connected. The workspace can now use '+model.value+'.';
      if(!workspace)emit('confirmed',context.value);
      return true;
    }catch(e){error.value=e.message}
    finally{loading.value=false}
  }
  function choose(id){
    model.value=id;saved.value=error.value='';
    tested.value=ids.value.includes(id);
    memory.set(localKey(),id);update();
  }
  onMounted(async()=>{
    await discover(model.value);
    if(configuration&&props.value){
      await Vue.nextTick();
      modelField.value?.focus();
    }
  });
  onUnmounted(()=>{ticket++;closed=true;clearTimeout(loginTimer);abort?.abort()});
  return ()=>{
    const cloud=key.value==='openrouter',s=props.state,locked=props.disabled||loading.value||testing.value;
    const choices=ids.value.filter(id=>!filter.value||id.toLowerCase().includes(filter.value.toLowerCase()));
    const dirty=workspace&&!active();
    const preference=s.override||s.projectPreference,offered=preference&&preference.id===model.value&&
      preference.provider===input().provider&&preference.endpoint===input().endpoint;
    const label=workspace?'Workspace model':'Model';
    return h('div',{class:['connection',{'modelForm':workspace}]},[
      workspace?h('p',{class:'usa-hint'},'Choose a provider and a model, then click Use model. All tabs share this workspace. Saved sessions remember their model.'):null,
      h('label',['Provider ',formControl('select',{'aria-label':'Provider',value:key.value,disabled:locked,onChange:e=>changeProvider(e.target.value)},
        providerChoices(key.value==='local'?endpoint.value:s.localEndpoint).map(([value,title])=>h('option',{value},title)))]),
      configuration&&!cloud?h('label',['Endpoint ',formControl('input',{type:'url',value:input().endpoint,disabled:locked,onInput:e=>{
        key.value='local';endpoint.value=e.target.value;tested.value=false;ids.value=[];model.value='';saved.value='';
      }})]):null,
      configuration&&cloud?accountForm(s):null,
      configuration&&cloud?h('label',['Granite tokens per second for estimates ',formControl('input',{type:'number',min:0.01,step:0.01,value:granite.value,onInput:e=>granite.value=e.target.value})]):null,
      cloud&&picks.value.length?toolPanel('modelPicks',[
        h('strong','Recommended for websites'),
        ...picks.value.map(p=>h('span',[button(p.label,()=>{filter.value='';choose(p.id)},locked,'usa-button--unstyled'),p.reason]))
      ]):null,
      ids.value.length>20?h('label',['Filter ',formControl('input',{type:'search',placeholder:'Search models',value:filter.value,onInput:e=>filter.value=e.target.value})]):null,
      h('label',[label+' ',formControl('select',{ref:modelField,id:workspace?'model':undefined,'aria-label':label,value:model.value,disabled:locked||!ids.value.length,onChange:e=>choose(e.target.value)},
        [...new Set([model.value,...choices])].filter(Boolean).map(id=>h('option',{value:id,title:id},id)).concat(!model.value?h('option',{value:''},loading.value?'Looking up models…':'Choose model'):[]))]),
      configuration&&!cloud?h('label',{class:'rememberServer'},[formControl('input',{type:'checkbox',checked:remember.value,onChange:e=>remember.value=e.target.checked}),' Remember this server and model on this computer']):null,
      configuration||workspace||error.value?button(error.value?'Retry':'Refresh models',()=>discover(),locked,'usa-button--unstyled'):null,
      configuration||dirty?button(configuration?'Connect provider':'Use model',()=>apply(),locked||!tested.value,workspace?'':'usa-button--outline'):null,
      configuration&&tested.value?testing.value?button('Stop check',()=>abort.abort(),false,'usa-button--outline'):
        button('Check model readiness',readiness,locked,'usa-button--outline'):null,
      configuration&&diagnostic.value?h('p',{role:'status'},diagnostic.value):null,
      dirty||props.review?button('Keep current',()=>emit('keep'),locked,'usa-button--unstyled'):null,
      workspace&&!dirty&&s.override&&s.projectPreference?button('Use project default',()=>{
        const p=s.projectPreference;key.value=connectionKey(p);endpoint.value=p.endpoint||s.localEndpoint;
        const lookup=discover(p.id),token=ticket;
        lookup.then(()=>{if(token===ticket&&tested.value)apply(true)});
      },locked,'usa-button--unstyled'):null,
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
  const source=ref('download'),folder=ref(''),file=ref(''),tag=ref('qwen2.5-coder:1.5b');
  const options=ref({port:8080,context:4096,layers:-1,threads:0});
  let timer,closed=false;
  async function update(action,extra={}){
    clearTimeout(timer);
    pending.value=true;
    error.value='';
    try{
      const result=await api('model-setup',{action,id:id.value,method:method.value,target:target.value,options:options.value,...extra});
      if(closed)return;
      const {tools:t,models,job}=result;
      if(!data.value){
        id.value=models.find(m=>m.id===job?.id)?.id||result.hardware?.pick||models[0].id;
        method.value=t.hf||t.python?'hf':t.curl?'curl':t.powershell?'powershell':'';
        folder.value=result.folder||'';
        if(result.options)options.value=result.options;
        target.value=t.ollama&&models.find(m=>m.id===id.value)?.parts===1?'ollama':t.llama?'llama':'file';
      }
      if(action==='files')file.value=result.files?.[0]||'';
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
    if(t.llama)targets.push(['llama','Start llama.cpp on port '+options.value.port]);
    const {files=[],managed=[],hardware,fast,binary,release}=data.value||{};
    const advanced=()=>disclosure('llama.cpp launch settings',[
      ...[['Port','port'],['Context tokens','context'],['CPU threads (0 for automatic)','threads'],['GPU layers (−1 for automatic, 0 for CPU)','layers']].map(([label,key])=>
        h('label',[label,formControl('input',{type:'number',disabled,value:options.value[key],onInput:e=>options.value[key]=Number(e.target.value)})])),
      h('p','Settings apply when starting a new server. Stop a managed server before switching models on the same port.')
    ],{level:3});
    return h('section',{class:'connection modelDownload'},[
      h('h2','Download a local model'),
      choice('Model source',source.value,[['download','Recommended GGUF downloads'],['disk','Use a file on this computer'],['ollama','Ollama library']],v=>{
        source.value=v;
        if(v==='disk')update('files');
      },{disabled}),
      ...managed.map(endpoint=>button('Stop managed server on '+new URL(endpoint).port,()=>update('shutdown',{endpoint}),disabled,'usa-button--outline')),
      source.value!=='ollama'&&!t.llama&&data.value?h('p',[
        release?button('Install llama.cpp '+release,()=>update('start',{target:'file',method:'release'}),disabled,'usa-button--outline'):null,
        h('a',{href:'https://github.com/ggml-org/llama.cpp/releases'},'Official llama.cpp releases'),
        release?' · Downloads and verifies a platform build from GitHub.':' · Set SPUD_LLAMA_SERVER to the full executable path.'
      ]):null,
      source.value!=='download'&&!t.ollama?h('p',[h('a',{href:'https://ollama.com/download'},'Install Ollama'),' and restart SpudCode.']):null,
      source.value==='disk'?[
        h('label',['Extra model folder on this computer',formControl('input',{value:folder.value,onInput:e=>folder.value=e.target.value})]),
        button('Remember folder and rescan',()=>update('files',{folder:folder.value.trim()}),disabled,'usa-button--outline'),
        files.length?choice('Found GGUF files',file.value,files.map(f=>[f,f]),v=>file.value=v,{disabled}):null,
        h('label',['Full path to a trusted GGUF file',formControl('input',{value:file.value,onInput:e=>file.value=e.target.value})]),
        binary?h('p',['Using ',h('code',binary)]):null,
        t.llama?advanced():null,
        t.llama?button('Start llama.cpp',()=>update('start',{method:'local',file:file.value,target:'llama'}),disabled||!file.value):null,
        t.ollama?button('Import a copy into Ollama',()=>update('start',{method:'local',file:file.value,target:'ollama'}),disabled||!file.value,'usa-button--outline'):null
      ]:source.value==='ollama'?[
        choice('Ollama model',tag.value,['qwen2.5-coder:1.5b','qwen2.5-coder:7b','qwen3:14b'].map(s=>[s,s]),v=>tag.value=v,{disabled}),
        h('p','Starts Ollama on port 11434 if needed. The model comes directly from its library.'),
        button('Download with Ollama',()=>update('start',{method:'pull',id:tag.value,target:'ollama'}),disabled||!t.ollama)
      ]:[
      hardware?h('p',hardware.free.toFixed(1)+' GB of '+hardware.total.toFixed(1)+' GB RAM free. '+(hardware.pick?'Estimates exclude GPU memory and large context windows.':'No listed model fits the current free RAM estimate.')):null,
      ...[[hardware?.pick,'Choose for websites'],[fast,'Choose for small edits']].filter(([v])=>v).map(([v,title])=>
        button(title+' · '+models.find(m=>m.id===v)?.name,()=>{id.value=v;if(target.value==='ollama'&&models.find(m=>m.id===v).parts>1)target.value='file'},disabled,'usa-button--unstyled')),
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
      model?.sites?h('p','Hosted benchmark · '+model.sites+' of 10 websites passed all checks. Local GGUF results can differ.'):null,
      target.value==='llama'?advanced():null,
      target.value==='ollama'?h('p','Starts Ollama if needed and creates or updates '+id.value+'. Allow space for a second copy.'):null,
      target.value==='llama'?h('p','Runs llama-server on 127.0.0.1 while SpudCode is open. Existing servers stay running.'):null,
      !busy&&model?button('Download and verify',()=>update('start'),disabled||!methods.length):null],
      busy?button('Stop setup',()=>update('stop'),pending.value,'usa-button--outline'):null,
      job?h('div',{class:'downloadResult'},[
        h('strong',job.method==='release'?'llama.cpp':job.method==='local'?'Existing GGUF':models.find(m=>m.id===job.id)?.name||job.id),
        feedback(job.error||job.message,job.error?'error':busy?'info':'success'),
        job.log?disclosure('Server startup log',[h('pre',job.log)],{level:3}):null,
        job.file?h('p',[job.method==='local'?'Selected file ':'Verified file ',h('code',job.file)]):null,
        job.ready?button('Select in provider settings',()=>emit('ready',job.ready),false,'usa-button--outline'):null
      ]):null,
      error.value?feedback([error.value,' ',button('Refresh setup',()=>update('status'),pending.value,'usa-button--unstyled')]):null
    ]);
  };
}};
pages.models={setup(){
  const selected=ref(routeParams().service==='openrouter'?{provider:'openrouter'}:null),selection=ref(0);
  const services=ref([]),checking=ref(false),error=ref('');
  async function scan(){
    checking.value=true;error.value='';
    try{services.value=(await api('discovery')).services}
    catch(e){error.value=e.message}finally{checking.value=false}
  }
  function choose(v){selected.value=v;selection.value++}
  onMounted(scan);
  return ()=>panel('Providers',[
    h('p','Connect a model for this workspace. Changes apply across tabs. You can edit and preview projects without a model.'),
    h('section',{class:'nearby'},[
      h('h2','On this computer'),
      ...services.value.filter(s=>s.count!==null||s.loading).map(s=>h('div',{key:s.endpoint},[
        h('strong',s.kind+' · '+new URL(s.endpoint).port),
        h('span',s.loading?'Loading model…':s.count===0?'Running without models':s.count===1?s.ids[0]:s.count+' models available'),
        s.loaded?h('span',s.loaded.length?'In memory · '+s.loaded.join(', '):'No model in memory'):null,
        s.count?button('Choose '+s.kind+' on '+new URL(s.endpoint).port,()=>choose({provider:'local',endpoint:s.endpoint,id:s.loaded?.find(id=>s.ids.includes(id))}),false,'usa-button--outline'):null
      ])),
      !checking.value&&!services.value.some(s=>s.count)?h('p','No models ready yet. Start a server below or enter its loopback address.'):null,
      button(checking.value?'Looking for servers…':'Check again',scan,checking.value,'usa-button--unstyled'),
      button('Set up OpenRouter',()=>choose({provider:'openrouter'}),false,'usa-button--unstyled'),feedback(error.value)
    ]),
    context.value.provider?h(ProviderPicker,{key:selection.value,value:selected.value,state:context.value,mode:'settings'}):null,
    context.value.profiles?.canTune?link('settings/harness',context.value.profiles.recommendation?'Review recommended preset':'Tune this model'):null,
    !demoSite&&context.value.provider?h(ModelDownload,{onReady:v=>{
      selected.value=v;
      selection.value++;
    }}):null
  ]);
}};
