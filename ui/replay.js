'use strict';
// Shared by the private session view, Markdown export and offline report command.
// Pair by event order within a task. Model call IDs and local ordinals can repeat.
const sessionTrace=(()=>{
  const editTools=['write_file','patch','apply_diff','apply_draft'];
  const ms=n=>!Number.isFinite(n)?'—':n<1000?n+' ms':n<60000?(n/1000).toFixed(1)+' s':Math.floor(n/60000)+'m '+Math.floor(n%60000/1000)+'s';
  function outcome(e){
    if(e.issue==='interrupted')return 'Interrupted';
    if(e.issue==='blocked')return 'Held by workflow';
    if(!e.ok){
      if(e.issue==='layout'||/Use a template directory/.test(e.text))return 'Path rejected';
      if(/File absent|Unknown file/.test(e.text))return 'File missing';
      if(/no tests ran|No passing tests/i.test(e.text))return 'No tests ran or passed';
      if(/SyntaxError/.test(e.text))return 'Syntax error';
      if(e.issue==='arguments')return 'Invalid request';
      return editTools.includes(e.name)?'Edit rejected':'Failed';
    }
    if(e.changed)return 'Saved';
    if(editTools.includes(e.name))return 'Unchanged';
    if(e.name==='memory_remember')return 'Note only';
    return 'OK';
  }
  function task(events){
    const rows=[],start=events[0].at,failures=new Map();
    let req,response,batch,turn,position,change,job,verified,reason,proof,first,firstRun,firstTests,last;
    let model=0,worker=0,tokens=0,timed=0,calls=0,tools=0,failed=0,saves=0,unchanged=0,largest=0;
    for(const e of events){
      const time=e.at-start;
      const row={e,time};
      rows.push(row);
      if(e.kind==='input')turn=e.turn;
      if(e.kind==='response'||e.kind==='extracted'){
        if(e.kind==='response'){
          response=e;model+=e.ms||0;calls++;
        }
        turn=e.turn;
        batch=e.calls||e.message?.tool_calls;
        position=0;
      }
      if(e.kind==='usage'){
        turn=e.turn;
        row.ms=e.ms??response?.ms;
        if(!response){model+=e.ms||0;calls++;position=0}
        if(Number.isFinite(e.output)&&row.ms>0){tokens+=e.output;timed+=row.ms}
        response=null;
      }
      if(e.kind==='request'){
        req=e;
        position=(position||0)+1;
        row.batch=e.batch||batch?.length;
        row.position=e.position||position;
        row.turn=e.turn||turn;
        largest=Math.max(largest,row.batch||1);
      }
      if(e.kind==='execution')job=e;
      if(e.kind==='result'){row.job=job;worker+=e.ms??(job?Math.max(0,e.at-job.at):0);job=null}
      if(['edit','restore','change'].includes(e.kind)||e.kind==='tool'&&e.changed&&!change){
        failures.clear();verified=null;proof=null;
        if(e.kind==='change'||e.kind==='tool'){first??=time;saves++}
        if(e.kind==='change')change=e;
        if(e.kind==='restore'&&e.revision!=null)verified='Restored checked revision #'+e.revision;
      }
      if(e.kind==='check'){
        if(e.ok){
          failures.clear();
          verified=e.gate==='smoke'?'Starter checks only · behavior unverified':'Public checks passed';
          if(e.gate!=='smoke')firstTests??=time;
        }else{failures.set('checks',e);verified=null}
      }
      if(e.kind==='tool'){
        tools++;
        row.req=req&&req.id===e.id?req:null;
        row.change=change;
        row.status=outcome(e);
        if(!e.ok)failed++;
        if(row.status==='Unchanged')unchanged++;
        if(['run','run_tests','run_gate','bash'].includes(e.name)){
          const key=e.name+' '+(e.target||'');
          if(!e.ok)failures.set(key,e);
          else{
            failures.delete(key);
            if(e.name==='run'){firstRun??=time;proof='Run succeeded · tests unverified'}
            if(e.name==='run_tests'&&e.gate!=='smoke'){
              proof='Test command succeeded';firstTests??=time;
            }
          }
        }
        req=null;change=null;
      }
      if(e.kind==='stop'){
        reason=e.reason;
        if(e.verification&&!verified)verified=e.verification;
      }
      if(e.kind==='change'||e.kind==='tool'&&e.changed)last=time;
    }
    const bad=failures.size>0||(!verified&&['failed_check','missing'].includes(reason));
    const verdict=bad?'Failed · unresolved checks':verified||proof||'Unverified';
    return {rows,reason,verdict,bad,model,worker,calls,tokens,timed,tools,failed,saves,unchanged,largest,
      first,firstRun,firstTests,last,elapsed:events.at(-1).at-start,failures:[...failures.values()]};
  }
  function analyse(events){
    const tasks=[];
    let group=[];
    for(const e of events){
      if(e.kind==='task'&&group.length){tasks.push(task(group));group=[]}
      group.push(e);
    }
    if(group.length)tasks.push(task(group));
    return tasks;
  }
  function stats(t){
    const fields=[ms(t.elapsed)+' elapsed',ms(t.model)+' waiting for model',t.calls+' model calls'];
    if(t.timed)fields.push(t.tokens+' output tokens',(1000*t.tokens/t.timed).toFixed(1)+' tokens/s effective');
    if(t.worker)fields.push(ms(t.worker)+' in workers');
    fields.push(t.tools+' tool calls',t.failed+' failed',t.saves+' saves',t.unchanged+' unchanged');
    if(t.largest>1)fields.push('Largest batch '+t.largest);
    if(t.tools)fields.push('First save '+ms(t.first),'First successful run '+ms(t.firstRun),'First successful test command '+ms(t.firstTests));
    if(t.last!=null)fields.push(ms(t.elapsed-t.last)+' since last save');
    return fields;
  }
  return {analyse,stats,ms,outcome};
})();
if(typeof module!=='undefined')module.exports=sessionTrace;

const elapsed=(r,e)=>Math.round((r.status==='recorded'?e.at:e.at-(r.events[0]?.at||r.started))/1000);
function eventName(e){
  return [e.kind==='tool'?e.ok?e.changed?'Edited':'OK':'Failed':e.kind,e.stage,e.name,e.target,e.issue,e.kind==='usage'?'Turn '+e.turn+' · '+(e.output??'?')+' tokens':''].filter(Boolean).join(' · ');
}
function metrics(r){
  const tools=r.events.filter(e=>e.kind==='tool');
  const tokens=r.events.reduce((n,e)=>n+(e.kind==='usage'&&Number.isFinite(e.output)?e.output:0),0);
  const edits=tools.filter(e=>e.changed);
  return [scoreText(r),tools.length,tools.filter(e=>!e.ok).length,tools.filter(e=>!e.ok&&e.name==='patch').length,edits.length,
    r.events.filter(e=>e.stage==='recover'||e.kind==='recommendation').length,
    edits.length?elapsed(r,edits.at(-1))+'s':'—',tokens||'—',r.elapsedMs&&tokens?(1000*tokens/r.elapsedMs).toFixed(1):'—'];
}
if(typeof window!=='undefined')window.replay={props:['run','peer'],setup(props){
  const cursor=ref(-1),playing=ref(false);
  let timer;
  function jump(i){cursor.value=i;clearInterval(timer);playing.value=false}
  function play(){
    if(playing.value)return jump(cursor.value);
    if(cursor.value<0||cursor.value>=props.run.events.length-1)cursor.value=0;
    playing.value=true;
    timer=setInterval(()=>{if(cursor.value+1>=props.run.events.length)jump(cursor.value);else cursor.value++},displayDelay.value);
  }
  onUnmounted(()=>clearInterval(timer));
  return ()=>{
    const r=props.run,all=r.events,len=all.length,i=cursor.value<0?len-1:Math.min(cursor.value,len-1),e=all[i];
    const before=all.slice(0,i+1),last=before.filter(x=>x.changed).at(-1);
    const a=metrics(r),b=props.peer?metrics(props.peer):null;
    return h('div',[
      r.status==='recorded'?h('p',{class:'storageNote'},'Real OpenRouter run · '+(r.tag||(r.mode==='baseline'?'spud-s7':'spud-s9'))+'. Tool names and timing retained. Source, prompts and raw output omitted.'):null,
      h('section',[h('h3','Run statistics'),
        b?h('p','Compared with '+props.peer.model+' · '+props.peer.mode):null,
        h('table',[h('thead',h('tr',['Metric','Selected',...(b?['Other']:[])].map(t=>h('th',t)))),
          h('tbody',['Score','Tool calls','Failed tools','Rejected patches','Edits','Recovery events','Last edit','Output tokens','Output tokens/s incl. tools'].map((t,j)=>h('tr',[h('td',t),h('td',a[j]),b?h('td',b[j]):null])))])
      ]),
      r.restored?h('p','The harness restored an earlier checked revision. The last edit may differ from the graded files.'):null,
      r.tag&&!r.testChanged?h('p',{class:'progress'},'The starter test file was unchanged.'):null,
      r.htmlChanged===false?h('p','The starter HTML was unchanged. Browser behavior was not graded.'):null,
      r.tests||r.details?.tests?h('p','Submitted tests · '+(r.tests||r.details.tests)):null,
      typeof (r.caughtBroken??r.details?.caughtBroken)==='boolean'?h('p',
        (r.caughtBroken??r.details?.caughtBroken)?'Tests caught the deliberately broken store.':'Tests still passed with a deliberately broken store.'):null,
      !len?h('p','Waiting for events…'):h('div',[
        h('div',{class:'playbar'},[
          button(playing.value?'Pause':'Play',play),button('Previous',()=>jump(i-1),i<=0,'usa-button--outline'),
          button('Next',()=>jump(i+1),i+1>=len,'usa-button--outline'),
          button('Latest',()=>jump(-1),false,'usa-button--unstyled')
        ]),
        h('input',{type:'range',min:0,max:len-1,value:i,'aria-label':'Event',onInput:event=>jump(Number(event.target.value))}),
        h('div',{class:'frame'},[
          h('b','Event '+(i+1)+' of '+len+' · '+elapsed(r,e)+'s'),
          h('p',eventName(e)),h('p',last?(elapsed(r,e)-elapsed(r,last))+'s since last edit':'No edits yet'),
          e.text?h('pre',e.text):null,
          e.args?h('pre',JSON.stringify(e.args,null,2)):null,
          e.kind==='usage'?h('p','Input tokens · '+(e.input??'unknown')):null,
          last?.content!=null?h('details',[h('summary','Last edited file · '+last.target),h('pre',last.content)]):null
        ]),
        h('div',{class:'timeline'},all.map((x,j)=>h('button',{
          class:[x.ok===false?'bad':x.changed?'good':'',i===j?'selected':''],
          onClick:()=>jump(j),'aria-current':i===j?'step':null,
          onVnodeUpdated:v=>{if(i===j&&playing.value)v.el.parentElement.scrollTop=v.el.offsetTop-64}
        },elapsed(r,x)+'s   '+eventName(x))))
      ]),
      r.files?h('details',[h('summary','Final files'),...Object.entries(r.files).map(([name,src])=>h('section',[h('strong',name),h('pre',src)]))]):null
    ]);
  };
}};
