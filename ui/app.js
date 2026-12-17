'use strict';
function duration(ms){
  if(!Number.isFinite(ms))return '—';
  if(ms<1000)return Math.round(ms)+' ms';
  if(ms<60000)return (ms/1000).toFixed(1)+' s';
  return Math.floor(ms/60000)+'m '+Math.floor(ms%60000/1000)+'s';
}
const rate=(tokens,ms)=>Number.isFinite(tokens)&&ms>0?(tokens*1000/ms).toFixed(1)+' tokens/s':'rate unavailable';
function modelTiming(events){
  let ms=0,calls=0,tokens=0,timed=0,waitingSince,last,lastRate;
  for(const e of events){
    if(e.kind==='input')waitingSince=e.at;
    if(e.kind==='response'){last=e;waitingSince=null;ms+=e.ms||0;calls++}
    if(e.kind==='stop'){last=null;waitingSince=null}
    if(e.kind==='usage'){
      const time=e.ms??last?.ms;
      if(Number.isFinite(e.output)&&time>0){tokens+=e.output;timed+=time}
      lastRate=e.decodeTps;
      last=null;
    }
  }
  return {ms,calls,tokens,timed,lastRate,waitingSince};
}
function timingStrip(stats,busy){
  const {ms,calls,tokens,timed,lastRate,waitingSince}=stats;
  const pending=busy&&waitingSince!=null;
  if(!calls&&!pending)return null;
  const wait=pending?Math.max(0,Date.now()-waitingSince):0;
  return h('div',{class:'timing'},[
    pending?h('strong',{class:'waiting'},'Waiting for model · '+duration(wait)):null,
    h('span','Model time '+duration(ms+wait)),
    h('span',calls+' completed '+(calls===1?'call':'calls')),
    h('span',timed?tokens.toLocaleString()+' output tokens':'Token count unavailable'),
    h('b',{title:'Output tokens divided by model request time for calls with usage data, including prompt processing and transport.'},timed?rate(tokens,timed)+' effective':'Rate unavailable'),
    Number.isFinite(lastRate)?h('span','Last decode '+lastRate.toFixed(1)+' tokens/s'):null
  ]);
}
function sessionHash(s){
  const id=routes.identity(s);
  return id?'#/workspace/'+id:'';
}
function sessionInput(s){
  return s.name?{name:s.name,id:s.active}:{tempId:s.tempId};
}
function downloadSession(data,format){
  const raw=format===true,site=format==='site',html=site||format==='html';
  const blob=new Blob([site?sessionSite(data):raw?JSON.stringify({...data,format:'spud-session-v1'},null,2):sessionTrace.report(data,html)],
    {type:raw?'application/json':html?'text/html;charset=utf-8':'text/markdown;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='spud-session-'+Date.now()+(raw?'.json':site?'.site.html':html?'.html':'.md');
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
// A read-only snapshot never changes the active project or feeds data to a model.
let imported;
function openViewer(data){
  // Disk imports have no durable identity. Never reuse the previous bare viewer.
  imported=data;
  go('viewer');
}
function readSession(s,view){
  const id=routes.identity(s);
  if(id)go('viewer/session/'+id,{view});
}
async function resumeSession(target){
  const now=await api('state');
  if(target.name===now.name){
    if(target.active!==now.active)await api('thread',{op:'open',id:target.active,name:now.name,active:now.active});
  }else await api('switch',{name:target.name,open:true,thread:target.active});
  go('workspace');
}
pages.viewer={setup(){
  const entry=destination.value,linked=!!entry.kind;
  const current=Vue.shallowRef(linked?null:imported),error=ref(''),copied=ref(''),loading=ref(linked);
  imported=null;
  function replace(data){
    if(linked)openViewer(data);
    else current.value=data;
  }
  let display;
  function position(d){
    return {event:d.event,task:Number(d.params.task),mode:routes.views[d.params.view]};
  }
  Vue.watch(destination,d=>{
    if(d.key===entry.key){copied.value='';display?.(position(d))}
  });
  function navigate({task,mode,event}){
    if(!linked)return;
    const view=Object.keys(routes.views).find(k=>routes.views[k]===mode);
    go(entry.key+(event?'/event/'+event:''),event?{}:{task,view});
  }
  async function copy(){
    const url=location.origin+location.pathname+location.hash;
    try{
      await navigator.clipboard.writeText(url);
      copied.value=demoSite&&entry.kind==='replay'?'Public replay link copied.':'Local link copied. Use a miniwebsite to share outside this installation.';
    }catch{copied.value=url}
  }
  onMounted(async()=>{
    if(!linked)return;
    try{
      if(entry.target)current.value=await api('transcript',sessionInput(entry.target));
      else current.value=await loadBenchmark(entry.recording,entry.kind==='replay');
    }catch(e){error.value='Cannot open recording. '+e.message}
    finally{loading.value=false}
  });
  async function load(file){
    error.value='';
    try{
      if(!file)return;
      if(file.size>32*1024*1024)throw Error('Choose a session under 32 MiB.');
      const data=JSON.parse(await file.text());
      if(!Array.isArray(data?.events)||!data.events.length||!data.events.every(e=>typeof e?.kind==='string'&&Number.isFinite(e.at)))throw Error('Choose a session JSON export with timestamped events.');
      replace(data.details&&data.model?benchmarkSnapshot(data):{title:String(data.title||file.name),events:data.events,benchmark:data.benchmark});
    }catch(e){error.value=e instanceof SyntaxError?'Invalid session JSON.':e.message}
  }
  return ()=>panel('Session viewer',[
    entry.returnRoute?h('p',h('a',{href:entry.returnRoute},'Return to '+({analytics:'Analytics',bench:'Benchmarks',projects:'Projects',jobs:'Jobs'})[routes.parse(entry.returnRoute,demoSite).page])):null,
    entry.target?.name?h('p',[link('projects/'+encodeURIComponent(entry.target.name),entry.target.name),' · Session '+entry.target.active]):null,
    !entry.returnRoute&&entry.recording&&current.value?.benchmark?link('bench/'+encodeURIComponent(entry.recording),'Back to Benchmarks'):null,
    loading.value?h('p','Loading recording…'):null,
    entry.target?.name&&current.value?button('Continue in workspace',async()=>{try{await resumeSession(entry.target)}catch(e){error.value=e.message}}):null,
    current.value&&!linked?h('p','Temporary import. Reloading or leaving this page closes the snapshot.'):null,
    linked&&current.value?button('Copy session link',copy,false,'usa-button--outline'):null,
    copied.value?h('p',{role:'status'},copied.value):null,
    current.value?.benchmark?.compact?h('p','Public replay only. The private transcript and code stay on the recording machine.'):
      h('p',current.value?'Private session. Review prompts, code and tool output before sharing.':'Open a local JSON export here or choose a session in Analytics → Recordings.'),
    !current.value?h('a',{href:'#/analytics/bonsai'},'Browse Bonsai recordings'):null,
    h('div',{class:'presets'},[
      h('label',['Open session JSON ',h('input',{type:'file',accept:'.json',onChange:e=>{load(e.target.files[0]);e.target.value=''}})]),
      context.value.active||context.value.tempId?button('View current session',()=>readSession(context.value)):null,
      current.value?button('Clear snapshot',()=>replace(null),false,'usa-button--unstyled'):null]),
    error.value?h('p',{class:'error',role:'alert'},error.value):null,
    current.value?h('div',{class:'presets'},[
      button('Download miniwebsite',()=>downloadSession(current.value,'site')),
      button('Download HTML report',()=>downloadSession(current.value,'html')),
      button('Download Markdown',()=>downloadSession(current.value,false),false,'usa-button--outline'),
      button('Download X-ray JSON',()=>downloadSession(current.value,true),false,'usa-button--outline')
    ]):null,
    current.value&&!current.value.events.length?h('p','No events in this session yet.'):current.value?h('div',{class:'sessionViewer',key:current.value.events,onVnodeMounted:v=>{
      try{display=renderViewer(v.el,current.value,sessionTrace,position(destination.value),linked?navigate:undefined)}catch{error.value='Cannot display this recording. Check the session format.'}
    }}):null
  ]);
}};
const SessionActions={props:['state'],setup(props){
  const message=ref(''),data=ref(null);
  async function copy(){
    const url=location.origin+location.pathname+'#/viewer/session/'+routes.identity(props.state);
    try{
      await navigator.clipboard.writeText(url);
      message.value=demoSite?'Link copied. Opens in this browser profile.':'Local link copied. Requires access to this running server. Share the export elsewhere.';
    }catch{message.value=url}
  }
  async function prepare(view=false){
    const s=props.state;
    if(view===true&&routes.identity(s))return readSession(s);
    try{
      const result=await api('transcript',sessionInput(s));
      data.value={format:'spud-session-v1',project:s.name,title:result.title||s.threads?.find(t=>t.id===s.active)?.title||'Temporary session',
        exportedAt:new Date().toISOString(),events:result.events};
      if(view===true){
        if(result.events.length)openViewer(data.value)
        else message.value='Start a task to record a session.';
        data.value=null;
      }
    }catch(e){message.value=e.message}
  }
  return ()=>h('div',{class:'sessionActions'},[
    button('Open viewer',()=>prepare(true),false,'usa-button--unstyled'),
    button('Export session',prepare,false,'usa-button--outline'),
    props.state.sessionLinks&&sessionHash(props.state)?button('Copy local link',copy,false,'usa-button--unstyled'):null,
    message.value?h('span',{role:'status'},message.value):null,
    data.value?h('dialog',{'aria-label':'Export session',onVnodeMounted:v=>v.el.showModal(),onClose:()=>data.value=null},[
      h('h2','Export session'),h('p',data.value.title+' · '+data.value.events.length+' recorded events'),
      h('p','Review before sharing. Reports contain private messages, arguments, diffs and output. The interactive miniwebsite and X-ray JSON also include private model inputs.'),
      h('div',{class:'presets'},[
        button('Download miniwebsite',()=>downloadSession(data.value,'site')),
        button('Download HTML report',()=>downloadSession(data.value,'html')),
        button('Download Markdown',()=>downloadSession(data.value,false)),
        button('Download X-ray JSON',()=>downloadSession(data.value,true),false,'usa-button--outline'),
        button('Close',e=>e.currentTarget.closest('dialog').close(),false,'usa-button--unstyled')])
    ]):null
  ]);
}};
function evidenceBlock(block,shorten){
  const {label,text}=block;
  const clipped=shorten&&(text.length>480||text.split('\n',10).length>9);
  const body=clipped?text.slice(0,480).split('\n',8).join('\n')+'\n… Show all for the complete '+(label||'record').toLowerCase():text;
  const diff=['Diff','Saved file'].includes(label);
  return h('div',{class:'evidenceBlock'},[label?h('b',label):null,h('pre',diff?
    body.split('\n').map(line=>h('span',{class:line.startsWith('+ ')?'added':line.startsWith('- ')?'removed':''},line+'\n')):body)]);
}
function taskSummary(t){
  const errors=t.rows.filter(r=>r.e.kind==='tool'&&!r.e.ok);
  const risk=t.bad||t.reason==='error';
  return h('section',{class:['proof',risk?'failed':'']},[
    h('strong',t.verdict),
    h('div',{class:'facts'},sessionTrace.stats(t).map(x=>h('span',x))),
    errors.length?h('div',{class:'jump'},[h('b','Failed calls'),...errors.map(r=>button('#'+r.e.id+' '+r.e.name+' · '+r.status,ev=>{
      const section=ev.currentTarget.closest('.taskLog');
      const node=section.querySelector('[data-index="'+r.index+'"]');
      node?.focus({preventScroll:true});node?.scrollIntoView({block:'center'});
    },false,'usa-button--unstyled'))]):null
  ]);
}
function transcriptRows(events,full){
  const tasks=sessionTrace.analyse(events);
  const note=sessionTrace.coverage(tasks);
  return tasks.map((t,index)=>{
    const output=[];
    if(!index&&note)output.push(h('p',{class:'storageNote'},note));
    let summary=false;
    for(const row of t.rows){
      const {e}=row;
      if(!full&&['transition','execution','result','input','response','extracted'].includes(e.kind)&&!e.failed)continue;
      const info=sessionTrace.describe(row);
      if(!info)continue;
      if(!summary&&['answer','stop'].includes(e.kind)&&(t.tools||t.granite)){
        output.push(taskSummary(t));summary=true;
      }
      const attrs={key:e.seq,'data-index':row.index,tabindex:info.bad?-1:undefined,
        class:['event',e.kind,e.stage,info.bad?'error':'']};
      if(e.kind==='stop'){output.push(h('div',attrs,info.title));continue}
      const compact=!full&&!info.bad&&!['answer','task','warning','error','recommendation'].includes(e.kind);
      const title=e.kind==='tool'&&e.target?info.title+' · '+e.target:info.title;
      output.push(h('section',attrs,[
        h('div',{class:'eventLine'},[h('strong',[title,sessionTrace.stepHelp(e)?h('span',{onVnodeMounted:v=>v.el.append(sessionTrace.stepTip(e))}):null]),h('span','+'+sessionTrace.ms(row.time))]),
        ...info.blocks.filter(b=>full||b.label!=='Call').map(b=>evidenceBlock(b,compact))
      ]));
    }
    if(!summary&&(t.tools||t.granite))output.push(taskSummary(t));
    return h('div',{class:'taskLog',key:t.rows[0].e.seq},output);
  });
}
function density(full){
  return h('div',{class:'density',role:'group','aria-label':'Detail level'},[false,true].map(value=>
    h('button',{type:'button','aria-pressed':full.value===value,onClick:()=>full.value=value},value?'Show all':'Compact')));
}
pages.session={setup(){
  const data=ref(null),error=ref(''),full=ref(false),inspect=ref(false);
  const target=destination.value.target;
  async function read(){
    try{if(!target.tempId&&(!target.name||!Number.isSafeInteger(target.active)))throw Error('Invalid session link');data.value=await api('transcript',sessionInput(target))}catch(e){error.value=e.message}
  }
  onMounted(read);
  async function resume(){
    try{
      await resumeSession(target);
    }catch(e){error.value=e.message}
  }
  return ()=>panel(data.value?.title||'Saved session',[
    error.value?h('p',{class:'error'},error.value):null,
    link('workspace','Return to active workspace'),
    data.value?h('section',[
      h('p','Read-only snapshot · '+(target.name||'Temporary session')),
      h('div',{class:'presets'},[target.name?button('Continue in workspace',resume):null,
        density(full),button('X-ray',()=>inspect.value=true),h(SessionActions,{state:{...target,sessionLinks:true}})]),
      timingStrip(modelTiming(data.value.events),false),
      ...transcriptRows(data.value.events,full.value),
      inspect.value?h(Inspector,{data:data.value,source:'viewer/session/'+routes.identity(target),onClose:()=>inspect.value=false}):null
    ]):null
  ]);
}};
const Inspector={props:['data','source'],emits:['close'],setup(props,{emit}){
  const search=ref(''),kind=ref(''),expanded=ref(true);
  return ()=>{
    const all=props.data.events;
    const summary=e=>[e.kind,e.name,e.stage,e.target,e.shell,e.from,e.to,e.reason,Number.isFinite(e.ms)?e.ms+'ms':'']
      .filter(v=>typeof v==='string'&&v).join(' ').slice(0,140);
    const rows=all.filter(e=>(!kind.value||e.kind===kind.value)&&(!search.value||JSON.stringify(e).toLowerCase().includes(search.value.toLowerCase())));
    return h('dialog',{class:'xray','aria-label':'Session X-ray',onVnodeMounted:v=>v.el.showModal(),onClose:()=>emit('close')},[
      h('div',{class:'row'},[h('h2','Session X-ray · '+props.data.title),button('Close X-ray',e=>e.currentTarget.closest('dialog').close())]),
      h('p','Snapshot of recorded events. Model inputs show new messages since the previous request, with offset zero for a fresh context. Private data may appear here.'),
      h('div',{class:'tracebar'},[
        h('input',{type:'search',placeholder:'Find text in any field','aria-label':'Search events',value:search.value,onInput:e=>search.value=e.target.value}),
        h('select',{'aria-label':'Event type',value:kind.value,onChange:e=>kind.value=e.target.value},[
          h('option',{value:''},'All types'),...[...new Set(all.map(e=>e.kind))].map(k=>h('option',{value:k},k))]),
        density(expanded),
        button('Open viewer',()=>props.source?go(props.source,{view:'raw'}):openViewer(props.data),!all.length),
        button('Download X-ray JSON',()=>downloadSession(props.data,true),false,'usa-button--outline'),
        h('b',rows.length+' of '+all.length)
      ]),
      ...rows.map(e=>h('article',{key:e.seq,class:'traceEvent'},[
        h('strong','#'+e.seq+' · '+new Date(e.at).toLocaleTimeString()+' · '+summary(e)),
        expanded.value?h('pre',JSON.stringify(e,null,2)):null
      ]))
    ]);
  };
}};
if(!demoSite)pages.jobs={setup(){
  const jobId=destination.value.job,items=ref([]),error=ref(''),loading=ref(true);
  let closed=false,timer;
  async function refresh(){
    try{
      items.value=(await api('jobs')).items;
    }catch(e){error.value=e.message}
    finally{loading.value=false;if(!closed)timer=setTimeout(refresh,2000)}
  }
  onMounted(refresh);
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  async function act(fn){
    error.value='';
    try{await fn()}catch(e){error.value=e.message}
  }
  return ()=>panel('Background jobs',[
    h('p','You can close the browser and terminal. Keep this computer awake and leave Docker and any local model server running. Each job owns its project until it stops.'),
    h('p','Run SpudCode again and return to Jobs to see progress. A session snapshot shows the latest saved events.'),
    error.value?h('p',{class:'error'},error.value):null,
    !items.value.length?h('p',loading.value?'Loading…':'No jobs yet. Open a saved project, enter a task and select Run in background.'):null,
    jobId?link('jobs','All jobs'):null,
    jobId&&!loading.value&&!items.value.some(j=>j.id===jobId)?h('p',{role:'alert'},'Job unavailable.'):null,
    ...items.value.filter(j=>!jobId||jobId===j.id).map(job=>{
      const busy=['starting','running'].includes(job.status);
      return h('section',{class:'credit',key:job.id},[
        h('h2',link('jobs/'+encodeURIComponent(job.id),job.name+' · Session '+job.thread+' · '+job.status)),
        h('p',new Date(job.started).toLocaleString()+' · '+duration((job.finished||Date.now())-job.started)+' · '+job.provider+' · '+job.model+' · '+job.mode),
        job.reason?h('p','Stop reason · '+job.reason+' · '+job.calls+' tool calls'):null,
        job.error?h('p',{class:'error'},job.error):null,
        job.granite?h('p',sessionTrace.projection(job.granite)):null,
        link('viewer/session/'+routes.identity({name:job.name,active:job.thread}),'View session'),
        jobId?h('p','This saved conversation can include later work on the same thread.'):null,
        busy?button('Cancel job',()=>act(()=>api('stop-job',{id:job.id})),false,'usa-button--secondary'):
          button('Open project',()=>act(async()=>{
            await api('switch',{name:job.name,open:true,thread:job.thread});await refreshContext();go('workspace');
          }),false,'usa-button--outline')
      ]);
    })
  ]);
}};
pages.workspace={setup(){
  const state=ref({mode:'connecting',files:[],available:[]}),feed=ref([]),text=ref(''),error=ref('');
  const models=ref([]),file=ref(''),code=ref(''),saving=ref(''),log=ref(null),waiting=ref(false);
  const projectName=ref(''),full=ref(false);
  const templates=ref([]),selection=ref(''),starting=ref(false);
  const attachment=ref(''),projects=ref([]),inspection=ref(null),follow=ref(!demoSite);
  const inspect=id=>action(async()=>{
    const title=state.value.threads?.find(t=>t.id===id)?.title||'Temporary';
    inspection.value={title,source:'viewer/session/'+routes.identity({...state.value,active:id}),...await api('transcript',{...sessionInput(state.value),id})};
  });
  async function switchProject(name){
    if(!name)return go('projects');
    if(name===state.value.name)return;
    if(text.value.trim()&&!confirm('Discard the unsent message and switch projects?'))return;
    locked.value=true;
    try{
      generation++;clearTimeout(timer);
      try{await api('switch',{name,open:true})}catch(e){await poll();throw e}
      feed.value=[];selection.value='';file.value='';attachment.value='';text.value='';
      await poll(true);
    }finally{locked.value=false}
  }
  const locked=ref(false);
  let timer,closed=false,generation=0;
  const moved=ref(false);
  async function change(op,id){
    if(locked.value)return;
    const draft=text.value,attached=attachment.value;
    if(op!=='rename'&&draft.trim()&&!confirm('Discard the unsent message and change sessions?'))return;
    const title=['new','rename'].includes(op)?prompt('Session title',op==='rename'?state.value.threads.find(t=>t.id===id).title:''):undefined;
    if(title===null)return;
    locked.value=true;
    try{
      generation++;clearTimeout(timer);
      try{await api('thread',{op,id,title,name:state.value.name,active:state.value.active})}catch(e){await poll();throw e}
      text.value=op==='rename'?draft:'';attachment.value=op==='rename'?attached:'';feed.value=[];
      await poll(op!=='rename');
    }finally{locked.value=false}
  }
  async function importSession(e,s){
    const file=e.target.files[0];
    e.target.value='';
    if(!file)return;
    if(file.size>32*1024*1024)throw Error('Choose a session JSON smaller than 32 MiB.');
    if(text.value.trim())throw Error('Send or clear the current draft first.');
    let data;
    try{data=JSON.parse(await file.text())}catch{throw Error('Choose valid exported session JSON.')}
    if(data?.format!=='spud-session-v1')throw Error('Choose an exported session X-ray JSON.');
    locked.value=true;
    try{
      generation++;clearTimeout(timer);
      try{await api('import-thread',{name:s.name,active:s.active,data})}catch(e){await poll();throw e}
      feed.value=[];attachment.value='';
      await poll(true);
    }finally{locked.value=false}
  }
  function conversations(s,busy){
    if(!s.threads)return null;
    const active=s.threads.find(t=>t.id===s.active);
    return h('section',{class:'conversations'},[
      h('label',['Session ',h('select',{disabled:busy,value:s.active,onChange:e=>action(()=>change('open',Number(e.target.value)))},
        s.threads.filter(t=>!t.archived).map(t=>h('option',{value:t.id},t.title)))]),
      button('New session',()=>action(()=>change('new')),busy),
      h('details',[h('summary','Manage sessions and transcripts'),
        !demoSite&&s.sessionLinks?h('div',{class:'importTrace'},[
          h('label',['Import session JSON ',h('input',{type:'file',accept:'.json',disabled:busy,onChange:e=>action(()=>importSession(e,s))})]),
          h('p','Adds a session with fresh model context. Project files stay unchanged.')
        ]):null,
        button('Rename',()=>action(()=>change('rename',active.id)),busy,'usa-button--outline'),
        button('Archive',()=>action(()=>change('archive',active.id)),busy,'usa-button--outline'),
        ...s.threads.map(t=>h('div',{class:'revision'},[
          h('b',t.title+(t.archived?' · archived':'')),
          link('viewer/session/'+routes.identity({...s,active:t.id}),'View transcript'),
          link('viewer/session/'+routes.identity({...s,active:t.id})+'?view=raw','X-ray'),
          t.archived?button('Reopen',()=>action(()=>change('open',t.id)),busy,'usa-button--unstyled'):null
        ]))]),
    ]);
  }
  async function action(fn){
    error.value='';
    try{await fn()}catch(e){error.value=e.message}
  }
  const loadingHistory=ref(false);
  function latest(){
    const target=document.querySelector('.compose')||log.value;
    target?.scrollIntoView({block:'nearest'});
  }
  async function earlier(){
    const before=feed.value[0]?.seq,current=generation;
    loadingHistory.value=true;
    try{
      const data=await api('state',{before,all:full.value});
      if(closed||current!==generation||state.value.active!==data.active||state.value.name!==data.name)return;
      const height=log.value.offsetHeight;
      feed.value=[...data.events,...feed.value];
      await nextTick();
      if(log.value)window.scrollBy(0,log.value.offsetHeight-height);
    }catch(e){error.value=e.message}finally{loadingHistory.value=false}
  }
  async function poll(deliberate=false){
    const current=generation;
    try{
      const after=feed.value.at(-1)?.seq;
      const data=await api('state',{after,all:full.value&&!after});
      if(current!==generation||closed)return;
      const prior=routes.identity(state.value),next=routes.identity(data);
      if(!deliberate&&!savingProject.value&&(
        prior&&prior!==next||!prior&&destination.value.target&&routes.identity(destination.value.target)!==next
      )){
        moved.value=true;
        return;
      }
      if(state.value.active!==data.active||state.value.name!==data.name){
        feed.value=[];
        if(state.value.active){text.value='';file.value='';attachment.value=''}
        if(after){timer=setTimeout(()=>poll(deliberate),0);return}
      }
      if(fileRequest){
        if(data.name===fileRequest.name&&data.files.includes(fileRequest.path)){
          attachment.value=fileRequest.path;
          text.value=fileRequest.text;
          nextTick(()=>document.getElementById('task')?.focus());
        }
        if(!demoSite||data.model)fileRequest=null;
      }
      const identityChange=state.value.name!==data.name;
      state.value=data;
      if(identityChange&&data.name)api('projects').then(r=>projects.value=r.items.filter(p=>!p.invalid)).catch(()=>{});
      context.value=data;
      const hash=sessionHash(data);
      if(route.value==='workspace'&&(data.name||data.hasWork)&&data.sessionLinks&&hash&&location.hash!==hash){
        if(deliberate)location.hash=hash;
        else if(!destination.value.target||savingProject.value)history.replaceState(null,'',hash);
      }
      if(prior!==next)savingProject.value=false;
      waiting.value=false;
      if(data.events.length){
        const stick=!after||log.value?.getBoundingClientRect().bottom<innerHeight+80;
        feed.value=[...feed.value,...data.events];
        if(file.value&&data.events.some(e=>e.changed&&e.target===file.value))await open(file.value);
        if(stick&&follow.value)await nextTick(latest);
      }
    }catch(e){error.value=e.message}
    if(!closed&&current===generation)timer=setTimeout(poll,state.value.busy?350:900);
  }
  Vue.watch(full,all=>{if(all&&feed.value[0]?.seq>1&&(state.value.active||state.value.tempId)&&!loadingHistory.value)earlier()});
  onMounted(()=>{poll();api('projects').then(r=>projects.value=r.items.filter(p=>!p.invalid)).catch(()=>{});action(async()=>{templates.value=(await api('templates')).items});action(async()=>{models.value=(await api('models')).ids})});
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  const open=async name=>{
    if(file.value!==name)code.value='Loading…';
    file.value=name;
    const result=await api('read',{path:name});
    if(file.value===name)code.value=result.content;
  };
  function chooser(s,busy){
    if(demoSite||s.mode==='draft'||!templates.value.length)return null;
    const current=templates.value.find(t=>t.id===(s.template||selection.value));
    const fresh=!s.name&&!s.template&&!s.files.length&&!feed.value.length;
    if(!fresh&&!s.template)return null;
    return h('section',{class:'chooser'},[
      fresh?h('label',{class:'usa-label',for:'template'},'New project'):h('h2',current?.title),
      fresh?h('select',{class:'usa-select',id:'template',value:selection.value,disabled:busy,
        onChange:e=>selection.value=e.target.value},[
        h('option',{value:''},'Empty project · '+s.stack),
        ...templates.value.map(t=>h('option',{value:t.id},t.title))
      ]):null,
      fresh&&current&&s.library?h('label',['Project name',h('input',{class:'usa-select',value:projectName.value,onInput:e=>projectName.value=e.target.value})]):null,
      current?h('p',current.guide):null,
      current?h('details',[
        h('summary','Review starter files and checks'),
        ...Object.entries(current.files).map(([path,content])=>h('section',[h('strong',path),h('pre',content)])),
        h('b','Required paths'),h('pre',current.required.join('\n')),
        h('b','Build'),h('pre',current.syntax),
        h('b','Tests'),h('pre',current.command||'Compare seeded SQLite rows with tests/expected.txt')
      ]):null,
      fresh&&current?button('Create project',()=>action(async()=>{
        starting.value=true;
        try{
          generation++;clearTimeout(timer);
          try{await api('template',{id:current.id,name:projectName.value})}
          finally{await poll(true)}
          selection.value='';
        }finally{starting.value=false}
      }),busy||s.library&&!projectName.value.trim()):null,
      !fresh&&s.mode==='sandbox'?button('Run checks',()=>action(()=>api('check')),busy,'usa-button--outline'):null,
      !fresh&&s.mode==='workspace'?h('p','Checks require sandbox mode.'):null
    ]);
  }
  function revisions(s,busy){
    if(s.chat||!s.revisions?.length||s.revisions.length<2)return null;
    const restore=id=>action(async()=>{
      await api('restore',{id});
      saving.value='';file.value='';
    });
    return h('details',[h('summary','Revision history'),
      button('Undo last change',()=>restore(s.undo),busy||!s.undo,'usa-button--outline'),
      ...s.revisions.slice(0,-1).reverse().map(r=>h('div',{class:'revision'},[
        h('b','#'+r.id+' '+r.label+(r.verified?' · checked':'')),
        h('div',{class:'row'},[
          button('Compare',()=>action(async()=>{
            code.value=(await api('diff',{id:r.id})).content;file.value='Changes since #'+r.id;
          }),busy,'usa-button--unstyled'),
          button('Restore',()=>restore(r.id),busy,'usa-button--unstyled')
        ])
      ]))]);
  }
  function send(background=false){
    if(!text.value.trim()||locked.value||waiting.value||starting.value||state.value.busy||selection.value&&!state.value.template&&!feed.value.length)return;
    action(async()=>{
      waiting.value=true;
      try{await api(background===true?'background':'run',{provider:state.value.provider,selected:state.value.model,task:text.value,path:attachment.value,tempId:state.value.tempId,active:state.value.active,name:state.value.name});text.value='';attachment.value='';saving.value='';if(background===true)go('jobs')}
      finally{waiting.value=false}
    });
  }
  function examples(s){
    const tasks=s.chat||s.mode==='draft'?
      ['Plan a script that backs up a folder.','Explain how to test a script with temporary files.']:
      [s.files.length?'Review the project and suggest a useful test.':'Write a script to list files by size.',
       s.stack==='sqlite'?'Write a query to find duplicate email addresses.':
       'Write a script to zip a folder.'+(s.mode==='sandbox'?' Test it on sample files.':'')];
    return h('section',{class:'examples'},[
      h('h2','Example tasks'),
      h('ul',tasks.map(q=>h('li',button(q,()=>{text.value=q;document.getElementById('task').focus()},false,'usa-button--unstyled'))))
    ]);
  }
  return ()=>{
    const s=state.value,busy=s.busy||locked.value||waiting.value||starting.value;
    if(moved.value)return panel('Active workspace changed',[
      h('p','Another tab changed the active session. Sending is paused. Copy your draft before leaving.'),
      text.value?h('textarea',{readonly:true,value:text.value,'aria-label':'Unsent draft'}):null,
      link('viewer/session/'+routes.identity(s),'View previous conversation'),
      button('Follow active workspace',()=>location.hash==='#/workspace'?location.reload():go('workspace'))
    ]);
    if(s.detached)return panel('Background session',[h('p','This workspace was handed to a background worker. Check the saved session or reopen the latest project from Jobs.'),button('View jobs',()=>go('jobs'))]);
    if(demoSite&&!s.name)return panel('Workspace',[h('p','Create a project or start a conversation with Session Project.'),button('Choose a project',()=>go('projects'))]);
    const events=feed.value;
    const focused=!!s.name||events.length>0;
    const active=events.findLast(e=>!['transition','usage','model'].includes(e.kind));
    const currentModel=s.model==='Auto'&&models.value.length===1?models.value[0]:s.model;
    const stats=s.timing||modelTiming(events);
    return h('div',{class:focused?'shell focused':'shell'},[
      s.demo?null:h('a',{class:'skip',href:'#task',onClick:e=>{e.preventDefault();document.getElementById('task').focus()}},'Skip to task'),
      h('main',{class:'wrap'},[
        h('div',{class:'work'},[
          h('div',{class:'sessionbar'},[
          h('h1',s.name||'Coding workspace'),
          s.library&&s.name?h('label',{class:'projectPicker'},['Project ',h('select',{value:s.name,disabled:busy,
            onChange:e=>{const name=e.target.value;e.target.value=s.name;action(()=>switchProject(name))}},[
              ...new Set([s.name,...projects.value.map(p=>p.name)])
            ].map(n=>h('option',{value:n},n)).concat(h('option',{value:''},'Create or open…')))]) :null,
          s.saveError?h('p',{class:'error'},'Unsaved · '+s.saveError):s.library?h('p',{class:'storage'},demoSite?(s.persistent?'Saved in this browser only.':'Temporary tab memory.'):s.name?'Autosaved in your project library':'Temporary session · Save through Projects before closing the server.'):null,
          conversations(s,busy),
          button('X-ray',()=>inspect(s.active),false,'usa-button--outline'),
          focused?h('label',[h('input',{type:'checkbox',checked:follow.value,onChange:e=>{follow.value=e.target.checked;if(e.target.checked)latest()}}),' Follow']):null,
          (s.tdd||s.investigate)?h('label',['Workflow ',h('select',{'aria-label':'Workflow',value:s.strategy,disabled:busy,onChange:e=>{
            const strategy=e.target.value;
            action(async()=>{await api('strategy',{strategy,name:s.name,active:s.active});s.strategy=strategy});
          }},[h('option',{value:'guided'},'Guided checks'),s.tdd?h('option',{value:'tdd'},'Test first (TDD)'):null,s.investigate?h('option',{value:'investigate'},'Investigate · no saved edits'):null])]):null,
          focused&&s.template&&s.mode==='sandbox'&&!s.chat?button('Run checks',()=>action(()=>api('check')),busy,'usa-button--outline'):null,
          focused&&s.files.length?button(demoSite?'Browse files':'Browse and export',()=>go(s.name?routes.filePath(s.name):'files'),busy,'usa-button--unstyled'):null,
          !demoSite?timingStrip(stats,s.busy):null
          ]),
          focused?h('div',{class:'sessionTools'},[
            density(full),h(SessionActions,{state:s}),
            !s.name&&s.library?h(SaveWork,{state:s,disabled:busy}):null
          ]):null,
          inspection.value?h(Inspector,{data:inspection.value,source:inspection.value.source,onClose:()=>inspection.value=null}):null,
          s.chat?h('p','Session Project · Conversation only. No files, tools or automated checks.'):focused?null:chooser(s,busy),
          s.provider==='openrouter'?h('p',{class:'warning'},'OpenRouter · '+s.model+' · Cloud requests include conversation, files read by tools and tool output. Charges may apply.'):null,
          h('div',{class:'log',ref:log,'aria-live':'polite'},[
            (s.active||s.tempId)&&events[0]?.seq>1?button('Load earlier messages',earlier,loadingHistory.value):null,
            ...transcriptRows(events,full.value),
            busy?h('div',{class:'progress'},active?.kind==='stage'?'Checking project…':starting.value?'Creating project…':active?.kind==='execution'?'Running inside Docker…':active?.kind==='request'?'Running '+active.name+' '+active.target:stats.waitingSince?'Waiting for the local model · '+duration(Date.now()-stats.waitingSince):'Working…'):null
          ]),
          error.value?h('p',{class:'error',role:'alert'},error.value):null,
          demoSite&&!s.model?button('Choose a model',()=>go('models')):s.demo?h('section',{class:'progress'},[
            h('h2','Scripted walkthrough'),
            h('p','No model is running. Watch a changed test fail, then see the implementation catch up. Docker runs the checks.'),
            !events.some(e=>e.kind==='task')?button('Start walkthrough',()=>{text.value='Export a title called Welcome. Update the test first.';send()},busy):null
          ]):h('div',{class:'compose'},[
            h('label',{class:'usa-label',for:'task'},events.length?'Follow-up task':'Describe your task'),
            s.background&&!s.name&&s.canSave?h('p','Save to a project to enable background tasks.'):null,
            h('div',{class:'usa-hint',id:'hint'},s.mode==='draft'?'Ask a question or describe the plan you need.':'Include the result you want and any files the assistant should use.'),
            attachment.value?button('Attached · '+attachment.value+' ×',()=>attachment.value='',busy,'usa-button--outline'):null,
            h('textarea',{id:'task',class:'usa-textarea','aria-describedby':'hint',value:text.value,rows:focused?3:6,onInput:e=>text.value=e.target.value,
              onKeydown:e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}}}),
            h('div',{class:'actions'},[busy?
              button('Stop',()=>action(()=>api('cancel')),false,'usa-button--secondary'):button('Send task',send,!text.value.trim()||!!selection.value&&!s.template&&!events.length),
              s.background&&s.name&&!busy?button('Run in background',()=>send(true),!text.value.trim()||!!s.saveError,'usa-button--outline'):null,
              h('span',{class:'shortcut'},'Ctrl + Enter to send')])
          ]),
          s.verification?h('section',[h('strong',s.verification.gate==='smoke'?'Starter checks only':s.verification.gate==='scaffold'?'Scaffold ready':s.verification.ok?'Checks passed':'Checks failed'),h('pre',s.verification.text)]):null,
          demoSite&&s.undo?h('section',[
            button('View changes',()=>action(async()=>{code.value=(await api('diff')).content;file.value='Last edit'})),
            button('Undo last change',()=>action(()=>api('restore')),busy,'usa-button--outline')
          ]):revisions(s,busy),
          !events.length&&!s.demo&&!focused?examples(s):null
        ]),
        h('details',{class:'meta',open:!focused},[h('summary','Session details, files and history'),
        h('aside',{'aria-label':'Workspace information'},[
          h('section',[
            h('div',{class:'row'},[h('h2','Session'),h('span',{class:'usa-tag'},busy?'Working':s.mode==='connecting'?'Connecting':'Ready')]),
            demoSite?button(s.model||'Models',()=>go('models'),busy):h('label',{class:'usa-label',for:'model'},s.provider==='openrouter'?'OpenRouter model':'Local model'),
            demoSite?null:h('select',{id:'model',class:'usa-select',disabled:busy,value:currentModel,
              onChange:e=>action(()=>api('select',{id:e.target.value}))},
              [...new Set([currentModel,...models.value])].filter(Boolean).map(id=>h('option',{value:id,title:id},id.split(/[\\/]/).at(-1)))),
            h('p',{class:'endpoint'},s.endpoint),
            s.chat?null:h('dl',['Stack',s.stack,'Access',s.mode].map((v,i)=>h(i%2?'dd':'dt',v))),
            h('p',demoSite?(s.chat?'Practice conversation only.':'Eliza can read a file and add a practice comment. No execution or grading.'):s.chat?'Conversation only.':s.mode==='sandbox'?'Programs run in disposable Docker containers.':s.mode==='workspace'?'Editing only. Execution is disabled.':'Text only. No file access.'),
            s.pending?button('Resume handoff',()=>action(()=>api('resume',{provider:s.provider,selected:s.model})),busy):null
          ]),
          !s.chat&&s.mode!=='draft'?h('section',[
            h('h2','Project files'),
            ...s.files.map(name=>button(name,()=>action(()=>open(name)),false,'usa-button--unstyled filename')),
            !s.files.length?h('p','Files you create will appear here.'):null,
            saving.value?h('p',saving.value):null
          ]):null,
          h('section',[h('h2','Available tools ('+s.available.length+')'),h('p',s.available.join(', '))])
        ])])
      ]),
      file.value?h('dialog',{'aria-label':file.value,onVnodeMounted:v=>v.el.showModal(),onClose:()=>file.value=''},[h('div',{class:'row'},[h('b',file.value),button('Close',e=>e.currentTarget.closest('dialog').close())]),h('pre',code.value)]):null
    ]);
  };
}};
if(!demoSite)mount();
