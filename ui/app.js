'use strict';
const {h,createApp,ref,nextTick,onMounted,onUnmounted}=Vue;
const key=location.hash.slice(1)||sessionStorage.getItem('spud');
if(key)sessionStorage.setItem('spud',key);
history.replaceState(null,'','/');
const button=(title,onClick,disabled=false,cls='')=>h('button',{onClick,disabled,class:['usa-button',cls]},title);
async function api(name,data={}){
  const res=await fetch('/'+name,{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)});
  const value=await res.json();
  if(!res.ok)throw Error(value.error||'Request failed');
  return value;
}
createApp({setup(){
  const state=ref({mode:'connecting',files:[],available:[]}),feed=ref([]),text=ref(''),error=ref('');
  const models=ref([]),file=ref(''),code=ref(''),saving=ref(''),log=ref(null),waiting=ref(false);
  const templates=ref([]),selection=ref(''),starting=ref(false);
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
  onMounted(()=>{poll();action(async()=>{templates.value=(await api('templates')).items});action(async()=>{models.value=(await api('models')).ids})});
  onUnmounted(()=>{closed=true;clearTimeout(timer)});
  const open=async name=>{
    if(file.value!==name)code.value='Loading…';
    file.value=name;
    const result=await api('read',{path:name});
    if(file.value===name)code.value=result.content;
  };
  function chooser(s,busy){
    if(s.mode==='draft'||!templates.value.length)return null;
    const current=templates.value.find(t=>t.id===(s.template||selection.value));
    const fresh=!s.template&&!s.files.length&&!feed.value.length;
    if(!fresh&&!s.template)return null;
    return h('section',{class:'chooser'},[
      fresh?h('label',{class:'usa-label',for:'template'},'New project'):h('h2',current?.title),
      fresh?h('select',{class:'usa-select',id:'template',value:selection.value,disabled:busy,
        onChange:e=>selection.value=e.target.value},[
        h('option',{value:''},'Empty project · '+s.stack),
        ...templates.value.map(t=>h('option',{value:t.id},t.title))
      ]):null,
      current?h('p',current.guide):null,
      current?h('details',[
        h('summary','Review starter files and checks'),
        ...Object.entries(current.files).map(([path,content])=>h('details',[h('summary',path),h('pre',content)])),
        h('b','Required paths'),h('pre',current.required.join('\n')),
        h('b','Build'),h('pre',current.syntax),
        h('b','Tests'),h('pre',current.command||'Compare seeded SQLite rows with tests/expected.txt')
      ]):null,
      fresh&&current?button('Create project',()=>action(async()=>{
        starting.value=true;
        try{
          await api('template',{id:current.id});
          state.value=await api('state');
          selection.value='';
        }finally{starting.value=false}
      }),busy):null,
      !fresh&&s.mode==='sandbox'?button('Run checks',()=>action(()=>api('check')),busy,'usa-button--outline'):null,
      !fresh&&s.mode==='workspace'?h('p','Checks require sandbox mode.'):null
    ]);
  }
  function revisions(s,busy){
    if(!s.revisions?.length||s.revisions.length<2)return null;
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
  function send(){
    if(!text.value.trim()||waiting.value||starting.value||state.value.busy||selection.value&&!state.value.template&&!feed.value.length)return;
    action(async()=>{
      waiting.value=true;
      try{await api('run',{task:text.value});text.value='';saving.value=''}
      finally{waiting.value=false}
    });
  }
  function event(e){
    const props={key:e.seq,class:['event',e.kind,e.stage,e.ok===false?'error':'']};
    if(e.kind==='tool')return h('details',{...props,open:!e.ok},[
      h('summary',[(e.ok?'✓ ':'✕ ')+e.name+' '+e.target,h('small',e.ms+' ms')]),h('pre',e.text)]);
    if(e.kind==='stage')return h('details',{...props,open:e.stage==='recover'},[h('summary',e.stage+' · '+e.text.split('\n')[0].slice(0,90)),h('pre',e.text)]);
    if(e.kind==='request')return null;
    if(e.kind==='usage')return null;
    if(e.kind==='model')return null;
    if(e.kind==='stop')return h('div',props,'Turn ended · '+e.reason.replaceAll('_',' '));
    return h('section',props,[h('small',e.kind==='task'?'You':e.kind==='answer'?'SpudCode':e.kind),h('pre',e.text)]);
  }
  function examples(s){
    const tasks=s.mode==='draft'?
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
    const s=state.value,busy=s.busy||waiting.value||starting.value;
    const events=feed.value;
    const active=events.at(-1);
    const currentModel=s.model==='Auto'&&models.value.length===1?models.value[0]:s.model;
    const total=events.filter(e=>e.kind==='usage').reduce((n,e)=>n+(e.output||0),0);
    return h('div',{class:'shell'},[
      s.demo?null:h('a',{class:'skip',href:'#task',onClick:e=>{e.preventDefault();document.getElementById('task').focus()}},'Skip to task'),
      h('header',h('div',{class:'wrap row'},[
        h('strong',{class:'brand'},[h('span',{'aria-hidden':'true'},'🥔'),' SpudCode']),
        h('span',{class:'subtitle'},'Local coding assistant')
      ])),
      h('main',{class:'wrap'},[
        h('div',{class:'work'},[
          h('h1','Coding workspace'),
          chooser(s,busy),
          h('div',{class:'log',ref:log,'aria-live':'polite'},[
            ...events.map(event),
            busy?h('div',{class:'progress'},active?.kind==='stage'?'Checking project…':starting.value?'Creating project…':active?.kind==='request'?'Running '+active.name+' '+active.target:'Waiting for the local model…'):null
          ]),
          error.value?h('p',{class:'error',role:'alert'},error.value):null,
          s.demo?h('section',{class:'progress'},[
            h('h2','Scripted walkthrough'),
            h('p','No model is running. Watch a changed test fail, then see the implementation catch up. Docker runs the checks.'),
            !events.some(e=>e.kind==='task')?button('Start walkthrough',()=>{text.value='Change the greeting from Hello to Welcome. Update the test first.';send()},busy):null
          ]):h('div',{class:'compose'},[
            h('label',{class:'usa-label',for:'task'},events.length?'Follow-up task':'Describe your task'),
            h('div',{class:'usa-hint',id:'hint'},s.mode==='draft'?'Ask a question or describe the plan you need.':'Include the result you want and any files the assistant should use.'),
            h('textarea',{id:'task',class:'usa-textarea','aria-describedby':'hint',value:text.value,rows:events.length?3:6,onInput:e=>text.value=e.target.value,
              onKeydown:e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}}}),
            h('div',{class:'actions'},[busy?
              button('Stop',()=>action(()=>api('cancel')),false,'usa-button--secondary'):button('Send task',send,!text.value.trim()||!!selection.value&&!s.template&&!events.length),
              h('span',{class:'shortcut'},'Ctrl + Enter to send')])
          ]),
          !events.length&&!s.demo?examples(s):null
        ]),
        h('aside',{'aria-label':'Workspace information'},[
          h('section',[
            h('div',{class:'row'},[h('h2','Session'),h('span',{class:'usa-tag'},busy?'Working':s.mode==='connecting'?'Connecting':'Ready')]),
            h('label',{class:'usa-label',for:'model'},'Local model'),
            h('select',{id:'model',class:'usa-select',disabled:busy,value:currentModel,
              onChange:e=>action(()=>api('select',{id:e.target.value}))},
              [...new Set([currentModel,...models.value])].filter(Boolean).map(id=>h('option',{value:id,title:id},id.split(/[\\/]/).at(-1)))),
            h('p',{class:'endpoint'},s.endpoint),
            h('dl',['Stack',s.stack,'Access',s.mode].map((v,i)=>h(i%2?'dd':'dt',v))),
            h('p',s.mode==='sandbox'?'Programs run in disposable Docker containers.':s.mode==='workspace'?'Files stay in memory. Execution is disabled.':'Text only. No file access.'),
            s.pending?button('Resume handoff',()=>action(()=>api('resume')),busy):null
          ]),
          s.mode!=='draft'?h('section',[
            h('h2','Project files'),
            ...s.files.map(name=>button(name,()=>action(()=>open(name)),false,'usa-button--unstyled filename')),
            !s.files.length?h('p','Files you create will appear here.'):button('Export to new folder',()=>action(async()=>{saving.value=(await api('save')).path}),busy,'usa-button--outline'),
            saving.value?h('p',saving.value):null
          ]):null,
          s.verification?h('section',[h('strong',s.verification.ok?'Checks passed':'Checks failed'),h('pre',s.verification.text)]):null,
          revisions(s,busy),
          h('details',[h('summary','Available tools ('+s.available.length+')'),h('pre',s.available.join('\n'))]),
          total?h('p',{class:'tokens'},total.toLocaleString()+' output tokens in view'):null
        ])
      ]),
      file.value?h('dialog',{'aria-label':file.value,onVnodeMounted:v=>v.el.showModal(),onClose:()=>file.value=''},[h('div',{class:'row'},[h('b',file.value),button('Close',e=>e.currentTarget.closest('dialog').close())]),h('pre',code.value)]):null
    ]);
  };
}}).mount('#app');
