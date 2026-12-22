'use strict';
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
  const path=ref(''),newPath=ref('');
  function defaults(e){
    return Applets.create(e.target==='site'?'modular':'custom',e.target,undefined,e.target==='site'?undefined:readFunction(e.draft)).project.snapshot();
  }
  function starter(e){
    const names=Object.keys(e.files||{}),file=names.includes(path.value)?path.value:names[0];
    const site=e.target==='site';
    function add(name,text){
      const files={...(e.files||defaults(e)),[name]:text};
      if(!name||!Object.hasOwn(files,name))throw Error('Enter a file name.');
      Applets.create(site?'modular':'custom',e.target,files,site?undefined:readFunction(e.draft));
      e.files=files;path.value=name;newPath.value='';
    }
    return h('section',[
      h('h2','Starter files'),
      h('p','Every run gets a clean copy. All starter files are public to the model. The bench including files must fit in 64 KiB.'),
      !e.files?button('Customize starter',()=>act(()=>{e.files=defaults(e)}),false,'usa-button--outline'):[
        toolPanel('',[
          choice('Starter file',file,names.map(n=>[n,n]),v=>path.value=v),
          site?h('label',['New file path',formControl('input',{value:newPath.value,placeholder:'src/game.js',onInput:v=>newPath.value=v.target.value})]):null,
          site?button('Add file',()=>act(()=>add(newPath.value.trim(),'')),!newPath.value.trim()||names.includes(newPath.value.trim())):null,
          site&&!['app.js','style.css','index.html'].includes(file)?button('Remove file',()=>{delete e.files[file]},false,'usa-button--outline'):null,
          h('label',['Load text into selected file',formControl('input',{type:'file',onChange:v=>act(async()=>{
            const f=v.target.files[0];v.target.value='';
            if(!f)return;
            if(f.size>65536)throw Error('Use text up to 64 KiB.');
            add(file,new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
          })})])
        ]),
        h('label',['Starter source',formControl('textarea',{rows:8,spellcheck:false,value:e.files[file],onInput:v=>e.files[file]=v.target.value})]),
        button('Restore default starter',async()=>{if(await SpudUI.decide({title:'Discard customized starter files?',message:'This restores the original template.',action:'Restore starter'}))delete e.files},false,'usa-button--outline')
      ],
      site?button('Check starter interactions',()=>act(async()=>{
        const b=await api('bench-pack',{action:'validate',bench:manifest()});
        controller=new AbortController();
        try{
          const result=await checkWebsite(b.files||defaults(e),controller.signal,b.spec.examples,{target:'site',task:'modular'});
          if(result.ok)notice.value='Starter passed the interaction checks.';
          else error.value=result.text;
        }finally{controller=null}
      }),busy.value,'usa-button--outline'):null
    ]);
  }
  function manifest(){
    const {target,draft,name}=editor.value;
    const spec=target==='site'?{prompt:draft.prompt,examples:JSON.parse(editor.value.actions||'[]')}:readFunction(draft);
    editor.value.id??=crypto.randomUUID();
    return {format:'spud-bench',version:1,id:editor.value.id,revision:editor.value.revision||1,name,target,...(editor.value.tokens?{tokens:Number(editor.value.tokens)}:{}),...(editor.value.files?{files:editor.value.files}:{}),spec};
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
    addDraft({id:b.id,revision:b.revision,name:b.name,target:b.target,files:b.files,tokens:b.tokens,...(b.target==='site'?{actions:JSON.stringify(b.spec.examples),draft:functionDraft({prompt:b.spec.prompt,examples:[[2,4]]})}:{draft:functionDraft(b.spec)})});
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
    difference.value=['name','target','spec','files'].filter(k=>!Applets.equal(old[k],current[k]))
      .map(k=>k+' in version '+revision+'\n'+JSON.stringify(old[k],null,2)+'\nDraft\n'+JSON.stringify(current[k],null,2)).join('\n')||'This draft matches version '+revision+'.';
  }
  async function create(){
    const b=await publish();
    await api('switch',{id:b.target==='site'?'applet-modular':'applet-'+b.target,name:b.name.trim(),benchVersion:{id:b.id,revision:b.revision},...(b.target==='site'?{siteBench:b}:{spec:b.spec}),workflow:editor.value.draft.workflow});
    await refreshContext();go('workspace');
  }
  return ()=>{
    const e=editor.value;
    return panel('Benchmark Studio',[
      h('p','Describe a function or interactive site and give examples that define success. Your project gets its own copy of these examples. Draft changes stay in this browser at this address.'),
      toolPanel('',[
        savedDrafts.value.length?choice('Draft',String(activeDraft.value),savedDrafts.value.map((d,i)=>[String(i),(i+1)+' · '+(d.name||'Untitled')]),v=>{activeDraft.value=+v;editor.value=savedDrafts.value[+v];error.value=''}):null,
        button('New bench',()=>addDraft(fresh()),busy.value,'usa-button--outline'),
        choice('Copy built-in examples','',[['','Choose a task'],...Object.entries(Applets.tasks).map(([id,t])=>[id,t.title])],id=>{
          if(!id)return;
          const a=Applets.create(id,'web');
          addDraft({...fresh(),name:a.title,draft:functionDraft({prompt:a.prompt,examples:a.examples})});
        }),
        button('Duplicate',()=>addDraft({...JSON.parse(JSON.stringify(e)),id:crypto.randomUUID(),revision:1,name:(e.name||'Bench')+' copy'}),busy.value,'usa-button--outline'),
        h('label',['Import bench',formControl('input',{type:'file',accept:'.json,.zip,.toml',disabled:busy.value,onChange:ev=>act(()=>load(ev))})]),
        button('Export bench',()=>act(async()=>downloadArtifact('bench.json',JSON.stringify(await api('bench-pack',{action:'validate',bench:manifest()}),null,2),'application/json')),busy.value,'usa-button--outline'),
        button('Export ZIP',()=>act(async()=>{
          const {zip}=await api('bench-pack',{action:'pack',bench:manifest()});
          downloadArtifact('bench.zip',Uint8Array.from(atob(zip),c=>c.charCodeAt(0)),'application/zip');
        }),busy.value,'usa-button--outline')
      ]),
      h('label',['Project name',formControl('input',{value:e.name,maxlength:60,onInput:ev=>e.name=ev.target.value})]),
      h('label',['Output token limit (optional)',formControl('input',{type:'number',min:500,max:200000,step:500,placeholder:'16000',value:e.tokens??'',onInput:ev=>e.tokens=ev.target.value}),
        h('span',{class:'usa-hint'},'Raise this for harder tasks. Thinking counts. The default is 16,000.')]),
      choice('Language',e.target,[['web','JavaScript'],['typescript','TypeScript'],['sql','SQLite'],['lua','Lua'],['markdown','Markdown'],['schema','JSON Schema'],['python','Python · Pyodide'],['site','Interactive website']],async value=>{if(e.files&&!await SpudUI.decide({title:'Change language?',message:'This resets the starter files.',action:'Change language'}))return;delete e.files;e.target=value}),
      e.target==='site'?h('section',[
        h('label',['Website goal',formControl('textarea',{value:e.draft.prompt,onInput:ev=>e.draft.prompt=ev.target.value})]),
        h('label',['Interaction checks',formControl('textarea',{placeholder:'["add","!result=1"]',value:e.actions||'',onInput:ev=>e.actions=ev.target.value})]),
        h('p','Enter a JSON list of actions. For example, ["add","!result=1"] clicks the button with ID add and checks the result.'),
        h(WorkflowPicker,{label:'Workflow',methods:true,browser:true,agent:true,investigate:true,scripts:true,value:e.draft.workflow,onChange:v=>e.draft.workflow=v}),
      ]):functionFields(e.draft,e.target,context.value.extras),
      starter(e),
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
      button('Publish and run',()=>act(async()=>{const b=await publish();go('bench/new',{app:'studio-'+b.id+'-v'+b.revision,workflow:e.draft.workflow})}),busy.value||!e.name.trim()),
      button('Publish locally',()=>act(publish),busy.value,'usa-button--outline'),
      versions.value.length?choice('Compare draft with','',[['','Select published version'],...versions.value.map(n=>[String(n),'Version '+n])],v=>{if(v)act(()=>compare(+v))}):null,
      difference.value?h('pre',difference.value):null,
      button('Open in new project',()=>act(create),busy.value||!e.name.trim()),
      link('bench','Benchmark Runs'),
      e.target!=='site'?evaluationPanel(e):null
    ]);
  };
}};
