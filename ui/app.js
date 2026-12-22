'use strict';
pages.home={setup(){
  return ()=>h('main',{class:'wrap demoHome',id:'main',tabindex:-1},[
    h('section',{class:'demoIntro'},[
      h('div',[h('h1','What would you like to build?'),
        h('p','Start a project or try a small app with the model you have.'),
        toolPanel('homeActions',[
          button('New project',()=>go('projects',{create:1,env:'browser'})),
          link('projects','Open a project'),
          link('gallery/reader','Read long spreadsheet rows'),
          link('gallery/spreadsheet','Work with Excel or CSV'),
          link('gallery/office','Office tools')
        ])]),
      h('div',{class:'panel'},[
        h('h2','Workspace'),
        h('p',context.value.name||'Temporary session'),
        h('p',{class:'usa-hint'},context.value.modelLabel||context.value.model||'Choose a model in Settings.'),
        !context.value.model||context.value.model==='Auto'?link('settings/models','Set up a model'):null,
        link('workspace',context.value.name?'Continue in workspace':'Open workspace')])
    ]),
    h('section',{class:'homeLessons'},[h('h2','Try a model'),h('div',[
      ['gallery','Browse the gallery','Generate an app and try it with example data.'],
      ['studio','Benchmark Studio','Define an app with examples and turn it into a project.'],
      ['bench','Run a benchmark','Compare models on the same task.'],
      ['settings/models','Choose a model','Connect a local server or select a hosted model.']
    ].map(([id,title,note])=>h('a',{href:'#/'+id},[h('strong',title),h('span',note)])))])
  ]);
}};
function duration(ms){
  if(!Number.isFinite(ms))return '—';
  if(ms<1000)return Math.round(ms)+' ms';
  if(ms<60000)return (ms/1000).toFixed(1)+' s';
  return Math.floor(ms/60000)+'m '+Math.floor(ms%60000/1000)+'s';
}
const rate=(tokens,ms)=>Number.isFinite(tokens)&&ms>0?(tokens*1000/ms).toFixed(1)+' tokens/s':'rate unavailable';
function modelTiming(events){
  let cost,ms=0,calls=0,tokens=0,timed=0,waitingSince,last,lastRate;
  for(const e of events){
    if(e.kind==='input')waitingSince=e.at;
    if(e.kind==='response'){last=e;waitingSince=null;ms+=e.ms||0;calls++}
    if(e.kind==='stop'){last=null;waitingSince=null}
    if(e.kind==='usage'){
      if(Number.isFinite(e.cost))cost=(cost||0)+e.cost;
      const time=e.ms??last?.ms;
      if(Number.isFinite(e.output)&&time>0){tokens+=e.output;timed+=time}
      lastRate=e.decodeTps;
      last=null;
    }
  }
  return {ms,calls,tokens,timed,lastRate,waitingSince,cost};
}
// Say what is known about a run in progress without promising a finish time.
function progressStrip(events,{limit,live,busy,past}={}){
  const p=runProgress.measure(events,{limit,live});
  const {reply,best,grade,tests}=p,parts=[];
  // Tenths of a second would claim more than an estimate knows.
  const about=ms=>duration(ms<60000?Math.max(5000,Math.round(ms/5000)*5000):Math.round(ms/10000)*10000).replace('.0 s',' s');
  if(grade)parts.push(h('strong','Latest save '+grade.score+'/'+grade.total+(best.score>grade.score?' · best so far '+best.score+'/'+best.total:'')));
  else if(tests&&Number.isFinite(tests.passed))parts.push(h('strong',tests.passed+'/'+tests.total+' tests passed'));
  if(grade?.failed?.length)parts.push(h('span','Still failing · '+grade.failed.slice(0,3).join(', ')+(grade.failed.length>3?' and '+(grade.failed.length-3)+' more':'')));
  if(p.failed)parts.push(h('span',p.failed+' failed '+(p.failed===1?'check':'checks')+
    (p.odds&&busy?' · past runs went on to pass about 1 time in '+Math.round(1/p.odds):'')));
  if(p.added||p.removed)parts.push(h('span','+'+p.added+' −'+p.removed+' lines in '+p.files+(p.files===1?' file':' files')));
  if(limit)parts.push(h('span',(p.known?'':'At least ')+p.used.toLocaleString()+' of '+limit.toLocaleString()+' output tokens'));
  if(busy&&reply){
    const doing=reply.thinking?'Thinking':reply.target?'Writing '+reply.target:reply.tokens?'Writing a reply':reply.first?'Reading the task':'Reading its files';
    parts.push(h('span',{role:'status'},[doing,
      reply.share<1?'about '+Math.round(reply.share*100)+'% of its last reply':null,
      reply.speed&&reply.tokens?reply.speed.toFixed(reply.speed<10?1:0)+' tokens/s':null,
      reply.left?'about '+about(reply.left)+' left in this reply':
        reply.over?'longer than the last reply':
        reply.first&&past?'past runs took about '+about(past):null
    ].filter(Boolean).join(' · ')));
  }
  return parts.length?h('div',{class:'timing runProgress'},parts):null;
}
// Open-ended work has no score, so show what each try changed in its time.
function attemptStrip(events,{limitMs,busy}={}){
  const tries=runProgress.attempts(events).filter(t=>t.replies||t.added||t.removed||busy);
  if(!tries.length)return null;
  const started=events.findLast(e=>e.kind==='attempt')?.at||events[0]?.at;
  return h('ul',{class:'tryList'},tries.map((t,i)=>{
    const running=busy&&i===tries.length-1;
    const ms=running?Math.max(0,Date.now()-started):t.ms;
    return h('li',[h('strong',(tries.length>1?'Try '+t.number:running?'This task':'Last task')+' · '),
      [duration(ms)+(running&&limitMs?' of '+duration(limitMs):''),
        t.added||t.removed?'+'+t.added+' −'+t.removed+' lines in '+t.files+(t.files===1?' file':' files'):'no files changed'+(running?' yet':''),
        t.replies+(t.replies===1?' reply':' replies')].join(' · ')]);
  }));
}
function timingStrip(stats,busy){
  const {ms,calls,tokens,timed,lastRate,waitingSince}=stats;
  const pending=busy&&waitingSince!=null;
  if(!calls&&!pending)return null;
  const wait=pending?Math.max(0,Date.now()-waitingSince):0;
  return h('div',{class:'timing'},[
    pending?h('strong',{class:'waiting'},'Waiting for model · '+duration(wait)):null,
    Number.isFinite(stats.cost)?h('span','Reported cost $'+stats.cost.toFixed(5)):null,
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
  const blob=new Blob([site?sessionSite(data):raw?JSON.stringify({...data,format:'spud-session-v2',schemaVersion:2},null,2):sessionTrace.report(data,html)],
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
function exportDialog(data,close){
  return modal('Export session',close,[
    h('p',data.title+' · '+data.events.length+' recorded events'),
    h('p',data.benchmark?.compact?'Public replay only. The private transcript and code stay on the recording machine.':
      'Review before sharing. Reports contain private messages, arguments, diffs and output. The interactive replay and X-ray JSON also include private model inputs.'),
    h('div',{class:'presets'},[
      button('Download interactive replay',()=>downloadSession(data,'site')),
      button('Download HTML report',()=>downloadSession(data,'html'),false,'usa-button--outline'),
      button('Download Markdown',()=>downloadSession(data,false),false,'usa-button--outline'),
      button('Download X-ray JSON',()=>downloadSession(data,true),false,'usa-button--outline')
    ])
  ]);
}
const SaveRecording={props:['record'],emits:['close'],setup(props,{emit}){
  const name=ref(''),target=ref(''),items=ref([]),busy=ref(false),error=ref(''),recovery=ref(null);
  onMounted(async()=>{
    try{recovery.value=await api('recover',{record:props.record})}
    catch(e){recovery.value={level:'view',reason:e.message}}
  });
  onMounted(async()=>{
    try{items.value=(await api('projects')).items.filter(p=>!p.invalid)}catch(e){error.value=e.message}
  });
  async function save(){
    busy.value=true;error.value='';
    try{
      const result=await api('save-recording',{name:target.value||name.value.trim(),existing:!!target.value,record:props.record});
      if(!target.value){
        try{
          await api('switch',{name:result.name,open:true});await refreshContext();go('workspace');return;
        }catch(e){
          error.value='Saved as '+result.name+'. '+e.message+' Open it from Projects.';
          return;
        }
      }
      go('projects/'+encodeURIComponent(result.name));
    }catch(e){error.value=e.message}finally{busy.value=false}
  }
  return ()=>modal('Save to project',()=>emit('close'),[
    h('p',props.record.title),
    h('label',['Destination ',formControl('select',{value:target.value,disabled:busy.value,onChange:e=>target.value=e.target.value},[
      h('option',{value:''},'New project'),...items.value.map(p=>h('option',{value:p.name},p.name))
    ])]),
    !target.value&&recovery.value?.level!=='view'?h('label',['New project name',formControl('input',{autofocus:true,value:name.value,onInput:e=>name.value=e.target.value})]):null,
    h('p',target.value?'Save a separate candidate with its recording and any final files. Working files and conversations stay unchanged.':
      !recovery.value?'Checking retained files…':recovery.value.level==='view'?recovery.value.reason:
      (recovery.value.level==='session'?'Restore files and saved conversation context.':'Restore retained files and reconstruct context from available dialogue.')+
      ' The original recording and score stay unchanged. '+(recovery.value.environment==='browser'?'Runs in browser.':recovery.value.environment==='edit'?'Edit only.':'Archived project. Edit only.')),
    !target.value&&recovery.value?.model?h('p','Recorded model · '+recovery.value.model):null,
    feedback(error.value),
    button(target.value?'Attach candidate':recovery.value?.level==='session'?'Continue session':'Continue from files',save,busy.value||!target.value&&(!name.value.trim()||!recovery.value||recovery.value.level==='view'))
  ]);
}};
pages.viewer={setup(){
  const exporting=ref(false),saving=ref(false);
  const entry=destination.value,linked=!!entry.kind;
  const current=Vue.shallowRef(linked?null:imported),error=ref(''),copied=ref(''),loading=ref(linked);
  const artifactView=ref(entry.params.view==='artifact'),recent=ref(null);
  function toggleArtifact(){
    if(linked)go(entry.key,artifactView.value?{}:{view:'artifact'});
    else artifactView.value=!artifactView.value;
  }
  function recentList(){
    const data=recent.value;
    if(!data)return null;
    return h('section',[
      h('h2','Recent sessions'),
      ...data.sessions.map(t=>h('p',[
        link('viewer/session/'+routes.identity(t),t.name+' · '+t.title),
        ' · '+t.count+' events · '+new Date(t.at).toLocaleString(),
        t.artifact?[' · ',link('viewer/session/'+routes.identity(t)+'?view=artifact','Open artifact')]:null
      ])),
      !data.sessions.length?h('p',['No saved sessions yet. ',link('workspace','Start a task')]):null,
      h('h2','Recent benchmark recordings'),
      ...data.attempts.map(r=>h('p',[link('viewer/bench/'+encodeURIComponent(r.id),r.app+' · '+r.model),' · '+new Date(r.at).toLocaleString()])),
      link('analytics/recordings','All recordings and scores')
    ]);
  }
  imported=null;
  function replace(data){
    artifactView.value=false;
    if(linked)openViewer(data);
    else current.value=data;
  }
  let display;
  function position(d){
    return {event:d.event,task:Number(d.params.task),mode:routes.views[d.params.view]};
  }
  Vue.watch(destination,d=>{
    if(d.key===entry.key){copied.value='';artifactView.value=d.params.view==='artifact';if(!artifactView.value)display?.(position(d))}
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
      copied.value=demoSite&&entry.kind==='replay'?'Public replay link copied.':'Local link copied. It works on this installation.';
    }catch{copied.value=url}
  }
  onMounted(async()=>{
    if(!linked){
      if(!demoSite)try{recent.value=await api('recent')}catch(e){error.value=e.message}
      return;
    }
    try{
      if(entry.target)current.value=await api('transcript',sessionInput(entry.target));
      else if(entry.kind==='candidate')current.value=await api('candidate',{name:entry.project,id:entry.candidate});
      else current.value=await loadBenchmark(entry.recording,entry.kind==='replay');
      if(entry.params.continue==='1'&&!demoSite&&current.value.events.length)saving.value=true;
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
      if(data.format&&!['spud-session-v1','spud-session-v2'].includes(data.format)||data.schemaVersion>2)throw Error('Unsupported recording version.');
      const snapshot=data.details&&data.model?benchmarkSnapshot(data):{title:String(data.title||file.name),events:data.events,benchmark:data.benchmark,artifact:data.artifact,checkpoint:data.checkpoint};
      if(snapshot.artifact){
        const a=snapshot.artifact;
        if(!a.files||typeof a.files!=='object'||Array.isArray(a.files)||!Object.keys(a.files).length||
          Object.values(a.files).some(v=>typeof v!=='string')||['name','app','template','target','model','task','origin','execution'].some(k=>a[k]!=null&&typeof a[k]!=='string'))
          throw Error('Invalid artifact in recording.');
      }
      replace(snapshot);
    }catch(e){error.value=e instanceof SyntaxError?'Invalid session JSON.':e.message}
  }
  function heading(){
    const a=current.value?.artifact;
    if(demoSite||!a||!artifactView.value)return 'Session viewer';
    const title=Object.hasOwn(Applets.tasks,a.task)?Applets.tasks[a.task].title:Object.hasOwn(challengeTitles,a.app)?challenge(a.app):null;
    return 'Artifact · '+(title||entry.target?.name||current.value.title);
  }
  return ()=>panel(heading(),[
    toolPanel('viewerTools',[
      entry.returnRoute?h('a',{href:entry.returnRoute},'Return to '+({analytics:'Analytics',bench:'Benchmarks',projects:'Projects',jobs:'Jobs'})[routes.parse(entry.returnRoute,demoSite).page]):null,
      entry.target?.name?link('projects/'+encodeURIComponent(entry.target.name),entry.target.name+' · Session '+entry.target.active):null,
      entry.project?link('projects/'+encodeURIComponent(entry.project),entry.project):null,
      !entry.returnRoute&&entry.recording&&current.value?.benchmark?link('bench/'+encodeURIComponent(entry.recording),'Back to Benchmarks'):null,
      !linked&&current.value?[h('span','Temporary import'),infoTip('About temporary imports','Reloading or leaving this page closes the snapshot.')]:null,
      !demoSite&&current.value?.artifact?button(artifactView.value?'Back to recording':'Open artifact',toggleArtifact,false,artifactView.value?'usa-button--unstyled':''):null,
      current.value&&entry.target?.name?button('Continue in workspace',async()=>{try{await resumeSession(entry.target)}catch(e){error.value=e.message}},false,'usa-button--outline'):null,
      current.value?.events.length?[
        !demoSite&&context.value.library?button(current.value.artifact?'Continue as project':'Save to project',()=>saving.value=true,false,'usa-button--outline'):null,
        button('Export session',()=>exporting.value=true,false,'usa-button--unstyled'),
        linked?button('Copy link',copy,false,'usa-button--unstyled viewerLink'):null
      ]:null,
      !linked&&current.value?button('Clear snapshot',()=>replace(null),false,'usa-button--unstyled'):null
    ]),
    saving.value?h(SaveRecording,{record:current.value,onClose:()=>saving.value=false}):null,
    exporting.value?exportDialog(current.value,()=>exporting.value=false):null,
    loading.value?h('p','Loading recording…'):null,
    feedback(error.value),
    linked&&!loading.value&&!current.value?link('viewer','Choose another session'):null,
    current.value&&!current.value.events.length?h('p',['Nothing recorded yet. Send a task to start this session. ',entry.target?.tempId?link('workspace','Open workspace'):null]):null,
    copied.value?h('p',{role:'status'},copied.value):null,
    !demoSite&&current.value?.events.length&&!current.value.artifact&&!current.value.benchmark?.compact?
      h('p',['No final files were retained with this recording. ',entry.target?.name?link(routes.filePath(entry.target.name),'Browse current project files'):null]):null,
    !current.value&&!loading.value?h('div',{class:'presets'},[
      h('label',['Open session JSON ',formControl('input',{type:'file',accept:'.json',onChange:e=>{load(e.target.files[0]);e.target.value=''}})]),
      (context.value.hasEvents??context.value.events?.length)?button('View current session',()=>readSession(context.value)):null
    ]):null,
    !current.value&&!linked?recentList():null,
    !demoSite&&artifactView.value&&current.value?.artifact?h(ArtifactPanel,{artifact:current.value.artifact,preview:entry.kind==='bench'&&entry.params.preview==='1'}):
    current.value?.events.length?h('div',[
      h('div',{class:'sessionViewer',key:current.value.events,onVnodeMounted:v=>{
        try{display=renderViewer(v.el,current.value,sessionTrace,position(destination.value),linked?navigate:undefined)}catch{error.value='Cannot display this recording. Check the session format.'}
      }})
    ]):null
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
      data.value={format:'spud-session-v2',schemaVersion:2,project:s.name,title:result.title||s.threads?.find(t=>t.id===s.active)?.title||'Temporary session',
        exportedAt:new Date().toISOString(),events:result.events,artifact:result.artifact,checkpoint:result.checkpoint};
      if(view===true){
        if(result.events.length)openViewer(data.value)
        else message.value='Start a task to record a session.';
        data.value=null;
      }
    }catch(e){message.value=e.message}
  }
  return ()=>props.state.hasEvents===false?null:h('div',{class:'sessionActions'},[
    !demoSite&&props.state.hasArtifact?link('viewer/session/'+routes.identity(props.state)+'?view=artifact','Open artifact'):null,
    button('Open viewer',()=>prepare(true),false,'usa-button--unstyled'),
    button('Export session',prepare,false,'usa-button--outline'),
    props.state.sessionLinks&&sessionHash(props.state)?button('Copy local link',copy,false,'usa-button--unstyled'):null,
    message.value?h('span',{role:'status'},message.value):null,
    data.value?exportDialog(data.value,()=>data.value=null):null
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
    feedback(error.value),
    link('workspace','Return to active workspace'),
    data.value?h('section',[
      h('p','Read-only snapshot · '+(target.name||'Temporary session')+(demoSite?'':' · Resume in '+Artifact.environment(context.value.mode))),
      !data.value.events.length?h('p','No events yet. Continue in the workspace to send a task.'):null,
      h('div',{class:'presets'},[target.name?button('Continue in workspace',resume):null,
        ...data.value.events.length?[density(full),button('X-ray',()=>inspect.value=true),h(SessionActions,{state:{...target,sessionLinks:true,hasArtifact:!!data.value.artifact}})]:[]]),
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
    return dialogFrame('Session X-ray',[
      h('div',{class:'row'},[h('h2','Session X-ray · '+props.data.title),button('Close X-ray',e=>e.currentTarget.closest('dialog').close())]),
      h('p','Snapshot of recorded events. Model inputs show new messages since the previous request, with offset zero for a fresh context. Private data may appear here.'),
      h('div',{class:'tracebar'},[
        formControl('input',{type:'search',placeholder:'Find text in any field','aria-label':'Search events',value:search.value,onInput:e=>search.value=e.target.value}),
        formControl('select',{'aria-label':'Event type',value:kind.value,onChange:e=>kind.value=e.target.value},[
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
    ],{cls:'xray',close:()=>emit('close')});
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
    toolPanel('',[
      h('strong','Background jobs · '+items.value.length),
      infoTip('About background jobs','Each running job owns its project. Keep the computer awake and leave any local model server running. You can close the browser and terminal and reopen Jobs for progress.')
    ]),
    feedback(error.value),
    !items.value.length?h('p',loading.value?'Loading…':'No jobs yet. Open a saved project, enter a task and select Run in background.'):null,
    jobId?link('jobs','All jobs'):null,
    jobId&&!loading.value&&!items.value.some(j=>j.id===jobId)?feedback('Job unavailable.'):null,
    ...items.value.filter(j=>!jobId||jobId===j.id).map(job=>{
      const busy=['starting','running'].includes(job.status);
      return h('section',{class:'credit',key:job.id},[
        h('h2',link('jobs/'+encodeURIComponent(job.id),job.name+' · Session '+job.thread+' · '+job.status)),
        h('p',new Date(job.started).toLocaleString()+' · '+duration((job.finished||Date.now())-job.started)+' · '+job.provider+' · '+job.model+' · '+job.mode),
        job.reason?h('p','Stop reason · '+job.reason+' · '+job.calls+' tool calls'):null,
        feedback(job.error),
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
  const folder=ref(null),folderNotice=ref('');
  const consultation=Vue.shallowRef(null);
  function askConsultation(query,signal){
    return new Promise(resolve=>{
      function finish(value){
        signal.removeEventListener('abort',cancel);
        consultation.value=null;resolve(value);
      }
      const cancel=()=>finish(false);
      if(signal.aborted)return cancel();
      signal.addEventListener('abort',cancel,{once:true});
      consultation.value={query,finish};
    });
  }
  const modelDialog=ref(false),applying=ref(false),kept=ref('');
  const reviewKey=Vue.computed(()=>{
    const s=state.value,p=s.override||s.projectPreference;
    if(demoSite||!p||p.provider===s.provider&&p.id===s.model&&(p.provider==='openrouter'||p.endpoint===s.endpoint))return '';
    return JSON.stringify([routes.identity(s),s.provider,s.endpoint,s.model,p.provider,p.endpoint,p.id]);
  });
  const review=Vue.computed(()=>!!reviewKey.value&&kept.value!==reviewKey.value);
  const modelPending=Vue.computed(()=>applying.value||review.value);
  const manage=ref(false),file=ref(''),code=ref(''),saving=ref(''),log=ref(null),waiting=ref(false);
  const projectName=ref(''),full=ref(false);
  const templates=ref([]),selection=ref(''),starting=ref(false);
  const attachment=ref(''),projects=ref([]),inspection=ref(null),follow=ref(false);
  const inspect=id=>action(async()=>{
    const title=state.value.threads?.find(t=>t.id===id)?.title||'Temporary';
    inspection.value={title,source:'viewer/session/'+routes.identity({...state.value,active:id}),...await api('transcript',{...sessionInput(state.value),id})};
  });
  async function switchProject(name){
    if(!name)return go('projects');
    if(name===state.value.name)return;
    if(text.value.trim()&&!await SpudUI.decide({title:'Switch projects?',message:'Switching to '+name+' discards your unsent message.',action:'Discard and switch'}))return;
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
  async function change(op,id,clear=false){
    if(locked.value)return;
    const draft=text.value,attached=attachment.value;
    const discard=op!=='rename'&&!!draft.trim(),rename=op==='rename';
    const managed=manage.value;
    // Replace the manager while asking a question. Keep one dialog active.
    if(managed&&(discard||rename)){manage.value=false;await nextTick()}
    let title;
    if(clear){
      title='Session '+((state.value.threads?.length??state.value.temporarySessions??1)+1);
    }else if(op==='new'||rename){
      title=await SpudUI.sessionTitle({current:rename?state.value.threads.find(t=>t.id===id).title:undefined,discard});
      if(managed)manage.value=true;
      if(title===null)return;
    }else if(discard&&!await SpudUI.decide({title:'Change sessions?',message:'Changing sessions discards your unsent message.',action:'Discard and continue'})){
      manage.value=managed;return;
    }
    if(closed||moved.value)return;
    locked.value=true;
    try{
      generation++;clearTimeout(timer);
      try{await api('thread',{op,id,title,name:state.value.name,active:state.value.active,tempId:state.value.tempId})}catch(e){await poll();throw e}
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
    if(!['spud-session-v1','spud-session-v2'].includes(data?.format))throw Error('Choose an exported session X-ray JSON.');
    locked.value=true;
    try{
      generation++;clearTimeout(timer);
      try{await api('import-thread',{name:s.name,active:s.active,data})}catch(e){await poll();throw e}
      feed.value=[];attachment.value='';manage.value=false;
      await poll(true);
    }finally{locked.value=false}
  }
  function conversations(s,busy){
    if(!s.threads)return s.tempId&&feed.value.length?button('New session',()=>action(()=>change('new')),busy):null;
    const active=s.threads.find(t=>t.id===s.active);
    return h('section',{class:'conversations'},[
      h('label',['Session ',formControl('select',{disabled:busy,value:s.active,onChange:e=>{const id=Number(e.target.value);e.target.value=s.active;action(()=>change('open',id))}},
        s.threads.filter(t=>!t.archived).map(t=>h('option',{value:t.id},t.title)))]),
      button('New session',()=>action(()=>change('new')),busy),
      button('Manage sessions and transcripts',()=>manage.value=true,false,'usa-button--unstyled'),
      manage.value?modal('Manage sessions and transcripts',()=>manage.value=false,[
        feedback(error.value),
        !demoSite&&s.sessionLinks?h('div',{class:'importTrace'},[
          h('label',['Import session JSON ',formControl('input',{type:'file',accept:'.json',disabled:busy,onChange:e=>action(()=>importSession(e,s))})]),
          h('p','Adds a session with fresh model context. Project files stay unchanged.')
        ]):null,
        button('Rename',()=>action(()=>change('rename',active.id)),busy,'usa-button--outline'),
        button('Archive',()=>action(()=>change('archive',active.id)),busy,'usa-button--outline'),
        ...s.threads.map(t=>h('div',{class:'revision'},[
          h('b',t.title+(t.archived?' · archived':'')),
          t.count?link('viewer/session/'+routes.identity({...s,active:t.id}),'View transcript'):h('span','No tasks yet'),
          t.count?link('viewer/session/'+routes.identity({...s,active:t.id})+'?view=raw','X-ray'):null,
          t.archived?button('Reopen',()=>action(()=>change('open',t.id)),busy,'usa-button--unstyled'):null
        ]))]):null,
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
      if(prior!==next){kept.value='';modelDialog.value=false}
      if(!demoSite&&data.model==='Auto'&&state.value.model!=='Auto'&&data.provider==='local'&&!data.busy)
        api('models').catch(()=>{});
      state.value=data;
      if(identityChange&&data.name)loadProjects();
      context.value=data;
      const hash=sessionHash(data);
      if(route.value==='workspace'&&(data.name||data.hasWork)&&data.sessionLinks&&hash&&location.hash!==hash){
        // A temporary session replaces a short-lived address. Remounting the
        // workspace here can erase the first keystrokes in the fresh draft.
        if(deliberate&&data.name)location.hash=hash;
        else if(deliberate||!destination.value.target||savingProject.value)history.replaceState(null,'',hash);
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
  function loadProjects(){
    api('projects').then(r=>{
      projects.value=r.items.filter(p=>!p.invalid);
      if(r.folder)folder.value={href:r.folder,path:r.root};
    }).catch(()=>{});
  }
  async function copyFolder(){
    try{await navigator.clipboard.writeText(folder.value.path);folderNotice.value='Path copied'}
    catch{folderNotice.value=folder.value.path}
  }
  onMounted(()=>{poll();loadProjects();action(async()=>{templates.value=(await api('templates')).items})});
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  const open=async name=>{
    if(file.value!==name)code.value='Loading…';
    file.value=name;
    const result=await api('read',{path:name});
    if(file.value===name)code.value=result.content;
  };
  function chooser(s,busy){
    if(demoSite||s.mode==='draft'||!templates.value.length)return null;
    if(s.library&&!s.template&&!s.hasWork&&!feed.value.length)return h('p',[
      'Start with an empty '+s.stack+' workspace or ',link('projects?create=1','choose a project template'),'.'
    ]);
    const current=templates.value.find(t=>t.id===(s.template||selection.value));
    const fresh=!s.name&&!s.template&&!s.files.length&&!feed.value.length;
    if(!fresh&&!s.template)return null;
    return h('section',{class:'chooser'},[
      fresh?h('label',{class:'usa-label',for:'template'},s.library?'Optional starter':'New project'):h('h2',current?.title),
      fresh?formControl('select',{id:'template',value:selection.value,disabled:busy,
        onChange:e=>selection.value=e.target.value},[
        h('option',{value:''},'Empty project · '+s.stack),
        ...templates.value.map(t=>h('option',{value:t.id},t.title))
      ]):null,
      fresh&&current&&s.library?h('label',['Project name',formControl('input',{value:projectName.value,onInput:e=>projectName.value=e.target.value})]):null,
      current?h('p',current.guide):null,
      current?disclosure('Review starter files and checks',[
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
      !fresh&&s.mode==='workspace'?h('p','This project has no runner. Create a browser project to run checks.'):null
    ]);
  }
  function revisions(s,busy){
    if(s.chat||!s.revisions?.length||s.revisions.length<2)return null;
    const restore=id=>action(async()=>{
      await api('restore',{id});
      saving.value='';file.value='';
    });
    return disclosure('Revision history',[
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
  let controller;
  const liveEvents=Vue.shallowRef([]),liveLimit=ref(0),clock=ref(0);
  let ticking;
  onUnmounted(()=>clearInterval(ticking));
  const browserStatus=ref(''),repeat=ref(false),tries=ref(3),minutes=ref(5);
  Vue.watch(()=>[state.value.name,state.value.active,state.value.tempId,state.value.strategy].join('|'),()=>repeat.value=false);
  const loopOptions=()=>state.value.canLoop&&repeat.value?{tries:+tries.value,minutes:+minutes.value}:undefined;
  const validLoop=()=>!loopOptions()||Number.isInteger(+tries.value)&&+tries.value>=1&&+tries.value<=10&&
    Number.isInteger(+minutes.value)&&+minutes.value>=1&&+minutes.value<=120;
  onUnmounted(()=>controller?.abort());
  const extra=ref({minutes:5,turns:8,tokens:'',cost:.05});
  async function inBrowser(check=false,extend){
    if(controller)return;
    controller=new AbortController();
    locked.value=true;browserStatus.value='Starting browser…';
    liveEvents.value=[];liveLimit.value=0;
    ticking=setInterval(()=>clock.value++,1000);
    const input=attachment.value?'Focus file: '+attachment.value+'\n'+text.value:text.value;
    try{
      await browserTurn(state.value,check?null:input,controller,e=>{
        if(e.kind==='limit'){liveLimit.value=e.ms;return}
        if(e.at)liveEvents.value=[...liveEvents.value,e];
        // Only display the final answer from the committed transcript after browser-save.
        if(e.kind==='attempt')browserStatus.value=e.text;
        else if(e.kind==='answer')browserStatus.value='Saving session…';
        else if(['request','runtime','tool','error'].includes(e.kind))
          browserStatus.value=[e.name,e.text].filter(Boolean).join(' · ').slice(0,180);
      },check||extend?undefined:loopOptions(),askConsultation,extend);
      if(!check&&!extend){text.value='';attachment.value='';repeat.value=false}
    }finally{
      clearInterval(ticking);
      locked.value=false;controller=null;browserStatus.value='';
      if(!closed){generation++;clearTimeout(timer);await poll()}
    }
  }
  function send(background=false){
    if(applying.value||!text.value.trim()||locked.value||waiting.value||starting.value||state.value.busy||selection.value&&!state.value.template&&!feed.value.length)return;
    if(text.value.trim()==='/clear'&&(state.value.threads||state.value.tempId))
      return action(()=>change('new',undefined,true));
    if(text.value.trim()==='/model'&&!demoSite&&state.value.provider){
      text.value='';modelDialog.value=true;return;
    }
    if(!validLoop())return;
    if(review.value){modelDialog.value=true;return}
    if(!demoSite&&state.value.mode==='browser')return action(()=>inBrowser());
    action(async()=>{
      waiting.value=true;
      try{await api(background===true?'background':'run',{provider:state.value.provider,selected:state.value.model,endpoint:state.value.endpoint,task:text.value,loop:loopOptions(),path:attachment.value,tempId:state.value.tempId,active:state.value.active,name:state.value.name});repeat.value=false;text.value='';attachment.value='';saving.value='';if(background===true)go('jobs')}
      finally{waiting.value=false}
    });
  }
  // Follow the open tab while it works, then show what the last task changed.
  function currentTask(events){
    const working=!!controller;
    void clock.value;
    const list=working?liveEvents.value:events.slice(Math.max(0,events.findLastIndex(e=>e.kind==='task')));
    return !working&&state.value.busy?[]:list;
  }
  function examples(s){
    const tasks=s.chat||s.mode==='draft'?
      ['Plan a form that calculates a mileage claim.','Explain how to test a calculator with example inputs.']:
      [s.files.length?'Review the project and suggest a useful test.':'Build a mileage claim calculator.',
       s.stack==='sqlite'?'Write a query to find duplicate email addresses.':
       'Turn a CSV of expenses into totals by department.'];
    return h('section',{class:'examples'},[
      h('h2','Example tasks'),
      h('ul',tasks.map(q=>h('li',button(q,()=>{text.value=q;document.getElementById('task').focus()},false,'usa-button--unstyled'))))
    ]);
  }
  return ()=>{
    const s=state.value,busy=s.busy||locked.value||waiting.value||starting.value;
    if(moved.value)return panel('Active workspace changed',[
      h('p','Another tab changed the active session. Sending is paused. Copy your draft before leaving.'),
      text.value?formControl('textarea',{readonly:true,value:text.value,'aria-label':'Unsent draft'}):null,
      link('viewer/session/'+routes.identity(s),'View previous conversation'),
      button('Follow active workspace',()=>location.hash==='#/workspace'?location.reload():go('workspace'))
    ]);
    if(s.detached)return panel('Background session',[h('p','This workspace was handed to a background worker. Check the saved session or reopen the latest project from Jobs.'),button('View jobs',()=>go('jobs'))]);
    if(demoSite&&!s.name)return panel('Workspace',[h('p','Create a project or start a conversation with Session Project.'),button('Choose a project',()=>go('projects'))]);
    const events=feed.value;
    const canStart=!!s.threads||!!s.tempId&&events.length>0;
    const command=text.value.trim();
    const clear=command==='/clear'&&(s.threads||s.tempId);
    const pick=command==='/model'&&!demoSite&&s.provider;
    const focused=!!s.name||!!s.runtime||events.length>0||s.temporarySessions>1;
    const fresh=s.library&&!s.name&&!s.hasWork&&!s.template&&!s.demo;
    const pickEnvironment=async env=>{
      if(text.value.trim()&&!await SpudUI.decide({title:'Choose a workspace?',message:'Choosing a template discards your unsent message.',action:'Discard and choose'}))return;
      go('projects',{create:1,temporary:1,env});
    };
    const active=events.findLast(e=>!['transition','usage','model'].includes(e.kind));
    const stats=s.timing||modelTiming(events);
    const recent=demoSite||s.chat?[]:currentTask(events);
    return h('div',{class:focused?'shell focused':'shell'},[
      h('main',{id:'main',tabindex:-1,class:'wrap'},[
        h('div',{class:'work'},[
          h('div',{class:'sessionbar'},[
          h('h1',s.name||(s.library?'Temporary workspace':'Workspace')),
          !demoSite?h('strong',{class:'execution'},s.environment==='docker'&&s.mode==='workspace'?'Edit only · Archived project':Artifact.environment(s.mode,s.chat)):null,
          fresh?toolPanel('workspaceChoices',[
            button('In browser',()=>pickEnvironment('browser'),busy,'usa-button--outline'),
            button('Browse examples',()=>go('gallery'),busy,'usa-button--outline')
          ]):null,
          s.library&&s.name?h('label',{class:'projectPicker'},['Project ',formControl('select',{value:s.name,disabled:busy,
            onChange:e=>{const name=e.target.value;e.target.value=s.name;action(()=>switchProject(name))}},[
              ...new Set([s.name,...projects.value.map(p=>p.name)])
            ].map(n=>h('option',{value:n},n)).concat(h('option',{value:''},'Create or open…')))]) :null,
          s.saveError?feedback('Unsaved · '+s.saveError):s.library?h('p',{class:'storage'},demoSite?(s.persistent?'Saved in this browser only.':'Temporary tab memory.'):s.name?'Autosaved in your project library':'Temporary session · Save through Projects before closing the server.'):null,
          conversations(s,busy),
          events.length?button('X-ray',()=>inspect(s.active),false,'usa-button--outline'):null,
          events.length?button('Jump to latest',latest,false,'usa-button--unstyled'):null,
          events.length?h('label',[formControl('input',{type:'checkbox',checked:follow.value,onChange:e=>{follow.value=e.target.checked;if(e.target.checked)latest()}}),' Follow']):null,
          s.name&&s.runtime?.task==='custom'?link('projects/'+encodeURIComponent(s.name)+'?tab=task','Task & examples ('+s.runtime.spec.examples.length+')'):null,
          (s.tdd||s.investigate||s.agent)?h(WorkflowPicker,{label:'Workflow',value:s.strategy,disabled:busy,
            tdd:s.tdd,investigate:s.investigate,agent:s.agent,scripts:s.scripts,browser:s.mode==='browser',modular:s.runtime?.task==='modular',
            onChange:strategy=>action(async()=>{
              const result=await api('strategy',{strategy,name:s.name,active:s.active});
              s.strategy=strategy;s.available=result.available||s.available;
            })}):null,
          !demoSite&&focused&&s.template&&s.mode==='browser'&&!s.chat?button('Run checks',()=>action(()=>inBrowser(true)),busy,'usa-button--outline'):null,
          focused&&s.files.length?button(demoSite?'Browse files':'Files and preview',()=>go(s.name?routes.filePath(s.name):'files'),busy,'usa-button--unstyled'):null,
          s.name&&folder.value?h('span',{class:'folderTools'},[
            h('a',{href:folder.value.href,title:folder.value.path},'Autosave folder'),
            button('Copy path',copyFolder,false,'usa-button--unstyled'),
            folderNotice.value?h('span',{role:'status'},folderNotice.value):null
          ]):null,
          !demoSite?timingStrip(stats,s.busy):null
          ]),
          recent.length&&controller?progressStrip(recent,{busy:true}):null,
          recent.length?attemptStrip(recent,{limitMs:liveLimit.value,busy:!!controller}):null,
          !demoSite&&!busy&&s.continuation?h('section',{class:'limitRecovery'},[
            h('h3',({deadline:'Hit the time limit',turn_budget:'Hit the turn limit',tool_budget:'Hit the tool limit',spend_limit:'Reached a billing limit',token_limit:'Hit the output token limit'})[s.continuation.reason]||'Task paused'),
            h('p','Saved your current work. '+s.continuation.evidence),
            h('p',Math.ceil(s.continuation.elapsed/1000)+' seconds · '+s.continuation.calls+' model requests · '+s.continuation.outputs+' reported output tokens'+
              (s.provider==='openrouter'?' · $'+s.continuation.cost.toFixed(5)+' reported':'')),
            s.continuation.stale?feedback('The files, model or workflow changed. Start a new task from these files.'):
            s.continuation.unknown?feedback('Usage could not be confirmed. Check the provider before starting a new task.'):
            h('div',[
              h('p','Continue the same goal from this revision? Set the additional allowance for one attempt.'),
              h('div',{class:'row'},[
                ...[['minutes','Extra minutes',1,120],['turns','Extra requests',1,100],['tokens','Extra output tokens (optional)',64,1000000],
                  ...(s.provider==='openrouter'?[['cost','Extra USD threshold',.001,100]]:[])].map(([key,label,min,max])=>
                  h('label',[label,formControl('input',{type:'number',min,max,step:key==='cost'?'any':1,value:extra.value[key],onInput:e=>extra.value[key]=e.target.value})]))
              ]),
              s.provider==='openrouter'?h('p','The last request can cross the dollar threshold. Missing usage stops further calls.'):null,
              button('Continue',()=>action(()=>inBrowser(false,{id:s.continuation.id,minutes:+extra.value.minutes,turns:+extra.value.turns,
                tokens:extra.value.tokens===''?undefined:+extra.value.tokens,cost:+extra.value.cost})),busy)
            ]),
            button('Keep current work',()=>action(()=>api('browser-keep',{id:s.continuation.id})),busy,'usa-button--outline')
          ]):null,
          focused&&(events.length||!s.name)?h('div',{class:'sessionTools'},[
            events.length?density(full):null,h(SessionActions,{state:s}),
            !s.name&&s.library?h(SaveWork,{state:s,disabled:busy}):null
          ]):null,
          inspection.value?h(Inspector,{data:inspection.value,source:inspection.value.source,onClose:()=>inspection.value=null}):null,
          s.runtime&&!events.length?h('div',{class:'taskSummary'},[
            h('p',s.runtime.spec?.prompt||Applets.tasks[s.runtime.task]?.prompt||'Describe the website you want to build.'),
            ...s.runtime.spec?.examples.slice(0,3).map(([input,output])=>h('code',JSON.stringify(input)+' → '+JSON.stringify(output)))||[],
            s.runtime.spec?.examples.length>3?h('small','See Task & examples for all '+s.runtime.spec.examples.length+' pairs.'):null
          ]):s.chat?h('p','Session Project · Conversation only. No files, tools or automated checks.'):focused?null:chooser(s,busy),
          h('div',{class:'log',ref:log,'aria-live':'polite'},[
            (s.active||s.tempId)&&events[0]?.seq>1?button('Load earlier messages',earlier,loadingHistory.value):null,
            ...transcriptRows(events,full.value),
            browserStatus.value?h('div',{class:'progress',role:'status'},browserStatus.value):busy?h('div',{class:'progress'},active?.kind==='stage'?'Checking project…':starting.value?'Creating project…':active?.kind==='execution'?'Running checks…':active?.kind==='request'?'Running '+active.name+' '+active.target:stats.waitingSince?'Awaiting reply · '+duration(Date.now()-stats.waitingSince):'Working…'):null
          ]),
          !manage.value?feedback(error.value):null,
          demoSite&&!s.model?button('Choose a model',()=>go('models')):s.demo?h('section',{class:'progress'},[
            h('h2','Scripted walkthrough'),
            h('p','No model is running. Watch a changed test fail, then see the implementation catch up.'),
            !events.some(e=>e.kind==='task')?button('Start walkthrough',()=>{text.value='Export a title called Welcome. Update the test first.';send()},busy):null
          ]):h('div',{class:'compose'},[
            h('div',{class:'taskHeading'},[
              h('div',{class:'taskLabel'},[
                h('label',{class:'usa-label',for:'task'},events.length?'Follow-up task':'Describe your task'),
                events.length?h('span',{key:String(s.hasContext)},[infoTip('About follow-up tasks',
                  (s.hasContext===false?'The next task starts without earlier messages. ': 'The next task continues this session using recent messages. ')+
                  (s.chat?'':'Your current files stay in place. Manual edits and restores reset conversation context. ')+
                  (s.threads||s.tempId?'Choose New session or send /clear by itself to start fresh.':''))]):null
              ]),
              demoSite?link('settings/models',s.model||'Models'):s.provider?h('div',{class:'workspaceModel'},[
                h('span',{class:'modelProvider'},s.provider==='openrouter'?'OpenRouter':({ollama:'Ollama',llama:'llama.cpp'})[connectionKey(s)]||'Local'),
                h('strong',{title:s.model},s.modelLabel||s.model||'Auto'),
                actionButton(review.value?'Review model':'Change model',()=>modelDialog.value=true,
                  {disabled:busy||applying.value,'aria-haspopup':'dialog'})
              ]):null
            ]),
            consultation.value?modal('Allow one consultation?',()=>consultation.value?.finish(false),[
              h('p','Send this context to '+s.model+' via '+s.provider+' using the current task budget.'),
              h('pre',JSON.stringify(consultation.value.query,null,2)),
              button('Allow once',()=>consultation.value.finish(true)),
              button('Decline',()=>consultation.value.finish(false),false,'usa-button--outline')
            ]):null,
            modelDialog.value?modal('Choose a workspace model',()=>modelDialog.value=false,[
              h(ProviderPicker,{mode:'workspace',state:s,editingMode:s.editingMode,disabled:busy,review:review.value,
                value:review.value?undefined:s,
                onKeep:()=>{kept.value=reviewKey.value;modelDialog.value=false},
                // Escape can unmount the picker while a connection is in flight.
                onPending:async request=>{
                  applying.value=true;
                  try{
                    if(!await request||closed)return;
                    generation++;clearTimeout(timer);await poll();modelDialog.value=false;
                  }finally{applying.value=false}
                }
              })
            ]):null,
            review.value?h('p',{class:'usa-hint'},'Review the saved model choice before sending a task.'):null,
            s.background&&!s.name&&s.canSave?h('p','Save to a project to enable background tasks.'):null,
            h('div',{class:'usa-hint',id:'hint'},pick?'Open the model picker. This command stays local.':clear?
              'Start a new session with the current files. This command stays local.':s.mode==='draft'?'Ask a question or describe the plan you need.':'Include the result you want and any files the assistant should use.'),
            !demoSite&&s.canLoop&&s.strategy!=='investigate'&&!pick&&!clear?h('div',{class:'ralphControls'},[
              h('label',[formControl('input',{type:'checkbox',disabled:busy,checked:repeat.value,onChange:e=>repeat.value=e.target.checked}),' Ralph loop']),
              infoTip('About Ralph loop','Run checks on saved edits. If checks fail or time runs out, retry with the same goal and files, a fresh conversation and the latest failure. Each try may incur model charges. Stop ends the loop.'),
              repeat.value?h('div',{class:'row'},[
                h('label',['Minutes per try',formControl('input',{type:'number',min:1,max:120,required:true,value:minutes.value,disabled:busy,onInput:e=>minutes.value=e.target.value})]),
                h('label',['Total tries',formControl('input',{type:'number',min:1,max:10,required:true,value:tries.value,disabled:busy,onInput:e=>tries.value=e.target.value})]),
                validLoop()?h('span',{class:'usa-hint'},'Up to '+(+tries.value*+minutes.value)+' minutes for this task. Stops when checks pass.'+
                  (s.runtime?.target==='site'&&!s.hasInteractionCheck?' This site checks startup only. Add an interaction check in Project execution settings to test behavior.':'')):
                  feedback('Use whole numbers. Choose 1–120 minutes and 1–10 total tries.')
              ]):null
            ]):null,
            attachment.value?button('Attached · '+attachment.value+' ×',()=>attachment.value='',busy,'usa-button--outline'):null,
            formControl('textarea',{id:'task','aria-describedby':'hint',value:text.value,rows:focused?3:6,onInput:e=>text.value=e.target.value,
              onKeydown:e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}}}),
            h('div',{class:'actions'},[busy?
              button('Stop',()=>controller?controller.abort():action(()=>api('cancel')),false,'usa-button--secondary'):button(pick?'Choose model':clear?'Start fresh':'Send task',send,!validLoop()&&!clear&&!pick||applying.value||review.value&&!clear&&!pick||!command||!!selection.value&&!s.template&&!events.length),
              canStart?h('span',{class:'sessionAction'},[
                button('New session',()=>action(()=>change('new')),busy,'usa-button--outline'),
                infoTip('About new sessions',s.chat?'Start a new conversation without earlier messages.':
                  'Keep the current files and revisions. The new conversation starts without earlier messages. You can also send /clear.')
              ]):null,
              !pick&&!clear&&s.background&&s.name&&!busy?button('Run in background',()=>send(true),!validLoop()||modelPending.value||!text.value.trim()||!!s.saveError,'usa-button--outline'):null,
              h('span',{class:'shortcut'},'Ctrl + Enter to send')])
          ]),
          s.verification?h('section',[h('strong',s.verification.gate==='smoke'?'Starter checks only':s.verification.gate==='scaffold'?'Scaffold ready':s.verification.ok?'Checks passed':'Checks failed'),h('pre',s.verification.text)]):null,
          demoSite&&s.undo?h('section',[
            button('View changes',()=>action(async()=>{code.value=(await api('diff')).content;file.value='Last edit'})),
            button('Undo last change',()=>action(()=>api('restore')),busy,'usa-button--outline')
          ]):revisions(s,busy),
          !events.length&&!s.demo&&!focused?examples(s):null
        ]),
        disclosure('Session details, files and history',[
        h('aside',{'aria-label':'Workspace information'},[
          h('section',[
            h('div',{class:'row'},[h('h2','Session'),h('span',{class:'usa-tag'},busy?'Working':s.mode==='connecting'?'Connecting':'Ready')]),
            link('settings/models','Model provider settings'),
            h('p',{class:'endpoint'},s.endpoint),
            s.chat?null:h('dl',['Stack',s.stack,'Access',s.mode].map((v,i)=>h(i%2?'dd':'dt',v))),
            h('p',demoSite?(s.chat?'Practice conversation only.':'Eliza can read a file and add a practice comment. No execution or grading.'):s.chat?'Conversation only.':s.mode==='browser'?'Programs run in a browser sandbox.':s.mode==='workspace'?'Editing only. Execution is disabled.':'Text only. No file access.'),
            s.pending?button('Resume handoff',()=>action(()=>api('resume',{provider:s.provider,selected:s.model,endpoint:s.endpoint})),busy||modelPending.value):null
          ]),
          !s.chat&&s.mode!=='draft'?h('section',[
            h('h2','Project files'),
            ...s.files.map(name=>button(name,()=>action(()=>open(name)),false,'usa-button--unstyled filename')),
            !s.files.length?h('p','Files you create will appear here.'):null,
            saving.value?h('p',saving.value):null
          ]):null,
          h('section',[h('h2','Available tools ('+s.available.length+')'),h('p',s.available.join(', '))])
        ])],{cls:'meta',initial:!focused,key:'meta-'+focused})
      ]),
      file.value?dialogFrame(file.value,[h('div',{class:'row'},[h('b',file.value),button('Close',e=>e.currentTarget.closest('dialog').close())]),h('pre',code.value)],{close:()=>file.value=''}):null
    ]);
  };
}};
if(!demoSite&&document.getElementById('app'))mount();
