'use strict';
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
window.replay={props:['run','peer'],setup(props){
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
      h('details',{open:!!b},[h('summary','Run statistics'),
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
      r.files?h('details',[h('summary','Final files'),...Object.entries(r.files).map(([name,src])=>h('details',[h('summary',name),h('pre',src)]))]):null
    ]);
  };
}};
