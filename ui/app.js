'use strict';
const Inspector={props:['data'],emits:['close'],setup(props,{emit}){
  const search=ref(''),kind=ref(''),expanded=ref(false);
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
        button(expanded.value?'Collapse all':'Expand all',()=>expanded.value=!expanded.value,false,'usa-button--outline'),
        h('b',rows.length+' of '+all.length)
      ]),
      ...rows.map(e=>h('details',{key:e.seq+'-'+expanded.value,open:expanded.value},[
        h('summary','#'+e.seq+' · '+new Date(e.at).toLocaleTimeString()+' · '+summary(e)),
        h('pre',JSON.stringify(e,null,2))
      ]))
    ]);
  };
}};
pages.workspace={setup(){
  const state=ref({mode:'connecting',files:[],available:[]}),feed=ref([]),text=ref(''),error=ref('');
  const models=ref([]),file=ref(''),code=ref(''),saving=ref(''),log=ref(null),waiting=ref(false);
  const projectName=ref('');
  const templates=ref([]),selection=ref(''),starting=ref(false);
  const attachment=ref(''),projects=ref([]),inspection=ref(null),follow=ref(!demoSite);
  const inspect=id=>action(async()=>{
    const title=state.value.threads?.find(t=>t.id===id)?.title||'Temporary';
    inspection.value={title,...await api('transcript',{id})};
  });
  async function switchProject(name){
    if(!name)return go('projects');
    if(name===state.value.name)return;
    if(text.value.trim()&&!confirm('Discard the unsent message and switch projects?'))return;
    locked.value=true;
    try{
      await api('switch',{name,open:true});
      generation++;clearTimeout(timer);
      feed.value=[];selection.value='';file.value='';attachment.value='';text.value='';transcript.value=null;
      await poll();
    }finally{locked.value=false}
  }
  const transcript=ref(null),locked=ref(false);
  let timer,closed=false,generation=0;
  async function change(op,id){
    if(locked.value)return;
    const draft=text.value,attached=attachment.value;
    if(op!=='rename'&&draft.trim()&&!confirm('Discard the unsent message and change sessions?'))return;
    const title=['new','rename'].includes(op)?prompt('Session title',op==='rename'?state.value.threads.find(t=>t.id===id).title:''):undefined;
    if(title===null)return;
    locked.value=true;
    try{
      await api('thread',{op,id,title,name:state.value.name,active:state.value.active});
      generation++;
      clearTimeout(timer);
      text.value=op==='rename'?draft:'';attachment.value=op==='rename'?attached:'';feed.value=[];
      await poll();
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
        button('Rename',()=>action(()=>change('rename',active.id)),busy,'usa-button--outline'),
        button('Archive',()=>action(()=>change('archive',active.id)),busy,'usa-button--outline'),
        ...s.threads.map(t=>h('div',{class:'revision'},[
          h('b',t.title+(t.archived?' · archived':'')),
          button('View transcript',()=>action(async()=>transcript.value={...t,...await api('transcript',{id:t.id})}),false,'usa-button--unstyled'),
          button('X-ray',()=>inspect(t.id),false,'usa-button--unstyled'),
          t.archived?button('Reopen',()=>action(()=>change('open',t.id)),busy,'usa-button--unstyled'):null
        ]))]),
      transcript.value?h('dialog',{'aria-label':'Transcript',onVnodeMounted:v=>v.el.showModal(),onClose:()=>transcript.value=null},[
        button('Close transcript',e=>e.currentTarget.closest('dialog').close()),h('h2',transcript.value.title),
        ...transcript.value.events.map(e=>h('pre',e.kind+' · '+[e.name,e.target,e.text,e.reason,e.kind==='model'?e.id:''].filter(Boolean).join(' ')))
      ]):null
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
      const data=await api('state',{before});
      if(closed||current!==generation||state.value.active!==data.active||state.value.name!==data.name)return;
      const height=log.value.offsetHeight;
      feed.value=[...data.events,...feed.value];
      await nextTick();
      if(log.value)window.scrollBy(0,log.value.offsetHeight-height);
    }catch(e){error.value=e.message}finally{loadingHistory.value=false}
  }
  async function poll(){
    const current=generation;
    try{
      const after=feed.value.at(-1)?.seq;
      const data=await api('state',{after});
      if(current!==generation||closed)return;
      if(state.value.active!==data.active||state.value.name!==data.name){
        feed.value=[];
        if(state.value.active){text.value='';file.value='';attachment.value=''}
        if(after){timer=setTimeout(poll,0);return}
      }
      if(fileRequest){
        if(data.name===fileRequest.name&&data.files.includes(fileRequest.path)){
          attachment.value=fileRequest.path;
          text.value=fileRequest.text;
          nextTick(()=>document.getElementById('task')?.focus());
        }
        if(!demoSite||data.model)fileRequest=null;
      }
      state.value=data;
      context.value=data;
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
        ...Object.entries(current.files).map(([path,content])=>h('details',[h('summary',path),h('pre',content)])),
        h('b','Required paths'),h('pre',current.required.join('\n')),
        h('b','Build'),h('pre',current.syntax),
        h('b','Tests'),h('pre',current.command||'Compare seeded SQLite rows with tests/expected.txt')
      ]):null,
      fresh&&current?button('Create project',()=>action(async()=>{
        starting.value=true;
        try{
          await api('template',{id:current.id,name:projectName.value});refreshContext();
          state.value=await api('state');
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
  function send(){
    if(!text.value.trim()||locked.value||waiting.value||starting.value||state.value.busy||selection.value&&!state.value.template&&!feed.value.length)return;
    action(async()=>{
      waiting.value=true;
      try{await api('run',{task:text.value,path:attachment.value,active:state.value.active,name:state.value.name});text.value='';attachment.value='';saving.value=''}
      finally{waiting.value=false}
    });
  }
  function event(e){
    if(['input','response','execution','result','transition'].includes(e.kind))return null;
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
  function conversation(events){
    const result=[];
    let group=[];
    function flush(){
      const actions=group.filter(e=>e.kind==='tool'||e.kind==='stage');
      if(actions.length){
        const failed=actions.filter(e=>e.ok===false||e.stage==='recover').length;
        const last=actions.at(-1);
        result.push(h('details',{class:'activity',key:'actions-'+actions[0].seq,open:!!failed},[
          h('summary',actions.length+' steps · '+(failed?failed+' issues · ':'')+(last.name||last.text?.split('\n')[0]||last.stage).slice(0,90)),
          ...actions.map(event)
        ]));
      }
      group=[];
    }
    for(const e of events){
      if(['stage','tool'].includes(e.kind)){group.push(e);continue}
      if(['task','answer','stop','warning','restore','error','edit','recommendation'].includes(e.kind)){
        flush();result.push(event(e));
      }
    }
    flush();
    return result;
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
    if(demoSite&&!s.name)return panel('Workspace',[h('p','Create a project or start a conversation with Session Project.'),button('Choose a project',()=>go('projects'))]);
    const events=feed.value;
    const focused=!!s.name||events.length>0;
    const active=events.findLast(e=>!['transition','usage','model'].includes(e.kind));
    const currentModel=s.model==='Auto'&&models.value.length===1?models.value[0]:s.model;
    const total=events.filter(e=>e.kind==='usage').reduce((n,e)=>n+(e.output||0),0);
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
          s.tdd?h('label',['Workflow ',h('select',{'aria-label':'Workflow',value:s.strategy,disabled:busy,onChange:e=>{
            const strategy=e.target.value;
            action(async()=>{await api('strategy',{strategy,name:s.name,active:s.active});s.strategy=strategy});
          }},[h('option',{value:'guided'},'Guided checks'),h('option',{value:'tdd'},'Test first (TDD)')])]):null,
          focused&&s.template&&s.mode==='sandbox'&&!s.chat?button('Run checks',()=>action(()=>api('check')),busy,'usa-button--outline'):null,
          focused&&s.files.length?button(demoSite?'Browse files':'Browse and export',()=>go('files'),busy,'usa-button--unstyled'):null
          ]),
          inspection.value?h(Inspector,{data:inspection.value,onClose:()=>inspection.value=null}):null,
          s.chat?h('p','Session Project · Conversation only. No files, tools or automated checks.'):focused?null:chooser(s,busy),
          h('div',{class:'log',ref:log,'aria-live':'polite'},[
            s.active&&events[0]?.seq>1?button('Load earlier messages',earlier,loadingHistory.value):null,
            ...conversation(events),
            busy?h('div',{class:'progress'},active?.kind==='stage'?'Checking project…':starting.value?'Creating project…':active?.kind==='execution'?'Running inside Docker…':active?.kind==='request'?'Running '+active.name+' '+active.target:'Waiting for the local model…'):null
          ]),
          error.value?h('p',{class:'error',role:'alert'},error.value):null,
          demoSite&&!s.model?button('Choose a model',()=>go('models')):s.demo?h('section',{class:'progress'},[
            h('h2','Scripted walkthrough'),
            h('p','No model is running. Watch a changed test fail, then see the implementation catch up. Docker runs the checks.'),
            !events.some(e=>e.kind==='task')?button('Start walkthrough',()=>{text.value='Export a title called Welcome. Update the test first.';send()},busy):null
          ]):h('div',{class:'compose'},[
            h('label',{class:'usa-label',for:'task'},events.length?'Follow-up task':'Describe your task'),
            h('div',{class:'usa-hint',id:'hint'},s.mode==='draft'?'Ask a question or describe the plan you need.':'Include the result you want and any files the assistant should use.'),
            attachment.value?button('Attached · '+attachment.value+' ×',()=>attachment.value='',busy,'usa-button--outline'):null,
            h('textarea',{id:'task',class:'usa-textarea','aria-describedby':'hint',value:text.value,rows:focused?3:6,onInput:e=>text.value=e.target.value,
              onKeydown:e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}}}),
            h('div',{class:'actions'},[busy?
              button('Stop',()=>action(()=>api('cancel')),false,'usa-button--secondary'):button('Send task',send,!text.value.trim()||!!selection.value&&!s.template&&!events.length),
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
            demoSite?button(s.model||'Models',()=>go('models'),busy):h('label',{class:'usa-label',for:'model'},'Local model'),
            demoSite?null:h('select',{id:'model',class:'usa-select',disabled:busy,value:currentModel,
              onChange:e=>action(()=>api('select',{id:e.target.value}))},
              [...new Set([currentModel,...models.value])].filter(Boolean).map(id=>h('option',{value:id,title:id},id.split(/[\\/]/).at(-1)))),
            h('p',{class:'endpoint'},s.endpoint),
            s.chat?null:h('dl',['Stack',s.stack,'Access',s.mode].map((v,i)=>h(i%2?'dd':'dt',v))),
            h('p',demoSite?(s.chat?'Practice conversation only.':'Eliza can read a file and add a practice comment. No execution or grading.'):s.chat?'Conversation only.':s.mode==='sandbox'?'Programs run in disposable Docker containers.':s.mode==='workspace'?'Editing only. Execution is disabled.':'Text only. No file access.'),
            s.pending?button('Resume handoff',()=>action(()=>api('resume')),busy):null
          ]),
          !s.chat&&s.mode!=='draft'?h('section',[
            h('h2','Project files'),
            ...s.files.map(name=>button(name,()=>action(()=>open(name)),false,'usa-button--unstyled filename')),
            !s.files.length?h('p','Files you create will appear here.'):null,
            saving.value?h('p',saving.value):null
          ]):null,
          h('details',[h('summary','Available tools ('+s.available.length+')'),h('pre',s.available.join('\n'))]),
          total?h('p',{class:'tokens'},total.toLocaleString()+' output tokens in view'):null
        ])])
      ]),
      file.value?h('dialog',{'aria-label':file.value,onVnodeMounted:v=>v.el.showModal(),onClose:()=>file.value=''},[h('div',{class:'row'},[h('b',file.value),button('Close',e=>e.currentTarget.closest('dialog').close())]),h('pre',code.value)]):null
    ]);
  };
}};
if(!demoSite)mount();
