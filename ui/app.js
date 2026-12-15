'use strict';
const {h,createApp,ref,nextTick,onMounted,onUnmounted}=Vue;
const key=location.hash.slice(1)||sessionStorage.getItem('spud');
if(key)sessionStorage.setItem('spud',key);
history.replaceState(null,'','/');
const button=(title,onClick,disabled=false,cls='')=>h('button',{onClick,disabled,class:cls},title);
async function api(name,data={}){
  const res=await fetch('/'+name,{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)});
  const value=await res.json();
  if(!res.ok)throw Error(value.error||'Request failed');
  return value;
}
createApp({setup(){
  const state=ref({mode:'connecting',files:[],available:[]}),feed=ref([]),text=ref(''),error=ref('');
  const models=ref([]),file=ref(''),code=ref(''),saving=ref(''),log=ref(null),waiting=ref(false);
  let timer,closed=false;
  async function action(fn){
    error.value='';
    try{await fn()}catch(e){error.value=e.message}
  }
  async function poll(){
    try{
      const data=await api('state',{after:feed.value.at(-1)?.seq||0});
      state.value=data;
      waiting.value=false;
      if(data.events.length){
        const stick=!log.value||log.value.scrollHeight-log.value.scrollTop-log.value.clientHeight<80;
        feed.value=[...feed.value,...data.events].slice(-200);
        if(file.value&&data.events.some(e=>e.changed&&e.target===file.value))await open(file.value);
        if(stick)await nextTick(()=>{if(log.value)log.value.scrollTop=log.value.scrollHeight});
      }
    }catch(e){error.value=e.message}
    if(!closed)timer=setTimeout(poll,state.value.busy?350:900);
  }
  onMounted(()=>{poll();action(async()=>{models.value=(await api('models')).ids})});
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  const open=async name=>{
    if(file.value!==name)code.value='Loading…';
    file.value=name;
    const result=await api('read',{path:name});
    if(file.value===name)code.value=result.content;
  };
  function send(){
    if(!text.value.trim()||waiting.value||state.value.busy)return;
    action(async()=>{
      waiting.value=true;
      try{await api('run',{task:text.value});text.value='';saving.value=''}
      finally{waiting.value=false}
    });
  }
  function event(e){
    const props={key:e.seq,class:['event',e.kind,e.ok===false?'error':'']};
    if(e.kind==='tool')return h('details',{...props,open:!e.ok},[
      h('summary',[(e.ok?'✓ ':'✕ ')+e.name+' '+e.target,h('small',e.ms+' ms')]),h('pre',e.text)]);
    if(e.kind==='request')return null;
    if(e.kind==='usage')return null;
    if(e.kind==='model')return null;
    if(e.kind==='stop')return h('div',props,'Turn ended · '+e.reason.replaceAll('_',' '));
    return h('section',props,[h('small',e.kind==='task'?'You':e.kind==='answer'?'SpudCode':e.kind),h('pre',e.text)]);
  }
  function empty(){
    return h('section',{class:'empty'},[
      h('div',{class:'seed'},'✳'),h('h1','What are we building?'),
      h('p',state.value.mode==='draft'?'Ask for a plan. This session has no tools.':'Choose a starting task or write your own.'),
      ...['Write a Python script to zip a folder and test it on sample files.','Inspect the project and suggest the smallest useful test.'].map(q=>
        button(q,()=>{text.value=q;document.querySelector('textarea').focus()},false,'suggestion'))
    ]);
  }
  return ()=>{
    const s=state.value,busy=s.busy||waiting.value;
    const events=feed.value;
    const active=events.at(-1);
    const currentModel=s.model==='Auto'&&models.value.length===1?models.value[0]:s.model;
    const total=events.filter(e=>e.kind==='usage').reduce((n,e)=>n+(e.output||0),0);
    return h('div',{class:'shell'},[
      h('header',[h('b',[h('span',{class:'logo'},'>_'),' SpudCode']),h('span',{class:'tag'},s.stack),h('span',{class:'status'},'● '+(busy?'Working':'Ready'))]),
      h('main',[
        h('div',{class:'work'},[
          h('div',{class:'log',ref:log,'aria-live':'polite'},[
            ...(events.length?events.map(event):[empty()]),
            busy?h('div',{class:'progress'},active?.kind==='request'?'Running '+active.name+' '+active.target:'Waiting for the local model…'):null
          ]),
          error.value?h('p',{class:'error',role:'alert'},error.value):null,
          h('div',{class:'compose'},[
            h('textarea',{value:text.value,rows:3,placeholder:'Describe a task…',onInput:e=>text.value=e.target.value,
              onKeydown:e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}}}),
            h('div',{class:'row'},[h('small','Ctrl + Enter to send'),busy?
              button('Stop',()=>action(()=>api('cancel')),false,'red'):button('Send ↑',send,!text.value.trim(),'primary')])
          ])
        ]),
        h('aside',[
          h('small','Local model'),h('select',{disabled:busy,'aria-label':'Model',value:currentModel,
            onChange:e=>action(()=>api('select',{id:e.target.value}))},
            [...new Set([currentModel,...models.value])].filter(Boolean).map(id=>h('option',{value:id,title:id},id.split(/[\\/]/).at(-1)))),
          h('p',{class:'endpoint'},s.endpoint),
          h('div',{class:'row'},[h('strong','Access'),h('span',{class:'pill'},s.mode)]),
          h('p',s.mode==='sandbox'?'Programs run in disposable Docker workers.':s.mode==='workspace'?'In-memory edits only. No execution.':'Text only. No file access.'),
          s.pending?button('Resume handoff',()=>action(()=>api('resume')),busy):null,
          h('hr'),h('div',{class:'row'},[h('strong','Project files'),h('small',s.files.length)]),
          ...s.files.map(name=>button(name,()=>action(()=>open(name)),false,'filename')),
          !s.files.length?h('p','No files yet.'):button('Export to new folder',()=>action(async()=>{saving.value=(await api('save')).path}),busy),
          saving.value?h('p',saving.value):null,
          h('hr'),h('details',[h('summary','Available tools · '+s.available.length),h('pre',s.available.join('\n'))]),
          h('p',total.toLocaleString()+' reported output tokens in view')
        ])
      ]),
      file.value?h('dialog',{open:true},[h('div',{class:'row'},[h('b',file.value),button('Close',()=>file.value='')]),h('pre',code.value)]):null
    ]);
  };
}}).mount('#app');
