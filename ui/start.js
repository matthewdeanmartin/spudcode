'use strict';
(async()=>{
  const el=id=>document.getElementById(id);
  const service=el('service'),status=el('status'),failure=el('failure'),connect=el('connect');
  const names={ollama:'Ollama',llama:'llama.cpp',local:'Configured local server',openrouter:'OpenRouter'};
  const token=location.hash.slice(1);
  const label=id=>names[id]||(id.startsWith('llama')?'llama.cpp':id.startsWith('ollama')?'Ollama':'Local server');
  history.replaceState(null,'','/');
  let prefix,data;
  async function post(path,input={}){
    const headers={'Content-Type':'application/json'};
    if(!prefix&&token)headers.Authorization='Bearer '+token;
    const res=await fetch((prefix||'/')+path,{method:'POST',headers,body:JSON.stringify(input)});
    const result=await res.json();
    if(!res.ok)throw Error(result.error);
    return result;
  }
  function selected(){
    const id=service.value;
    const row=data.services.find(r=>r.id===id);
    const start=row?.count===null&&['ollama','llama'].includes(id);
    const needsSetup=start&&data.installed?.[id]===false||row?.count===0;
    el('setup').hidden=needsSetup;
    if(needsSetup){
      el('modelPath').hidden=true;
      connect.textContent='Set up a model';
      el('description').textContent=start?'No '+label(id)+' installation detected. Find an existing model or download one.':'The server is running without any models. Choose a file or download a model.';
      return false;
    }
    el('modelPath').hidden=!(start&&id==='llama');
    el('gguf').placeholder=data.gguf?'Use SPUD_GGUF or enter a different path':'Full path to an existing .gguf file';
    connect.textContent=id==='openrouter'?'Use OpenRouter':(start?'Start ':'Connect to ')+label(id);
    el('description').textContent=id==='openrouter'?
      (data.cloud?'Key detected. Choose a model in Workspace.':'Continue to sign in or use an existing API key.')+
        ' Prompts and tool results go to external providers. Charges may apply.':
      start?(id==='ollama'?'Starts ollama serve. Use an existing Ollama model.':'Starts llama-server with a model you already have.')+
        ' No model will be downloaded.':
      row.count===0?'Server running. Load a model, then check again.':
      row.count===null?'Start the server at '+row.endpoint+' and check again.':
      row.endpoint+' · '+(row.model||'Choose a model in Workspace.');
    return start;
  }
  async function check(){
    const previous=service.value;
    data=await post('status');
    const available=data.services.filter(r=>r.count);
    status.textContent=available.length?'Choose a running service or start another one.':'No local models are available yet.';
    service.replaceChildren();
    for(const row of data.services){
      if(row.id==='local'&&row.count===null)continue;
      const detail=row.count===null?'offline':row.count+' model'+(row.count===1?'':'s');
      service.add(new Option(label(row.id)+' · '+new URL(row.endpoint).port+' · '+detail,row.id));
    }
    service.add(new Option('OpenRouter · cloud','openrouter'));
    if([...service.options].some(o=>o.value===previous))service.value=previous;
    else if(available.length)service.value=available[0].id;
    selected();
  }
  async function act(task){
    failure.textContent='';
    const controls=document.querySelectorAll('button,input,select');
    controls.forEach(c=>c.disabled=true);
    try{await task()}catch(e){failure.textContent=e.message}
    finally{controls.forEach(c=>c.disabled=!data)}
  }
  async function open(later,setup=false){
    if(!later&&(el('setup').hidden||service.value==='openrouter'&&!data.cloud))later=setup=true;
    const start=!later&&selected();
    const provider=later?'later':service.value;
    const file=start&&provider==='llama'?el('gguf').value.trim().replace(/^"(.+)"$/,'$1'):'';
    const title=status.textContent;
    status.textContent=start?'Starting '+names[provider]+'…':'Opening SpudCode…';
    try{
      const url=new URL((await post('open',{provider,start,file})).url);
      if(setup)url.hash+=service.value==='openrouter'?'/openrouter':'/models';
      location.replace(url.href);
    }
    catch(e){status.textContent=title;throw e}
  }
  service.onchange=()=>{failure.textContent='';selected()};
  el('refresh').onclick=()=>act(check);
  el('setup').onclick=()=>act(()=>open(true,true));
  connect.onclick=()=>act(()=>open(false));
  el('later').onclick=()=>act(()=>open(true));
  await act(async()=>{prefix=(await post('bootstrap')).prefix;await check()});
})();
