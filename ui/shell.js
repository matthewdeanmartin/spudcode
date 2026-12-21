'use strict';
const {h,createApp,ref,nextTick,onMounted,onUnmounted}=Vue;
// Sort the full result set before applying any "Show more" limit. Keep VNodes
// intact so links and chart selection still point to the original recording.
function reportSortValue(cell){
  if(Array.isArray(cell))return cell.map(reportSortValue).join(' ');
  if(cell&&typeof cell==='object'){
    if(Object.hasOwn(cell.props||{},'data-sort'))return cell.props['data-sort'];
    return reportSortValue(cell.children);
  }
  return cell;
}
const ReportTable={props:['caption','headers','rows','limit'],setup(props){
  const sort=ref({column:-1}),sorter=makeTableSort();
  return ()=>{
    const {caption,headers,rows,limit}=props;
    const indices=sorter.order(rows,sort.value.column,sort.value.direction,reportSortValue);
    return h('div',{class:'dataScroll',tabindex:0,role:'region','aria-label':caption||'Run statistics'},[
      h('table',{class:'sortable'},[
        caption?h('caption',caption):null,
        h('thead',h('tr',headers.map((title,i)=>h('th',{scope:'col','aria-sort':sorter.state(sort.value,i)},
          sortControl(h,title,()=>sort.value=sorter.next(sort.value,i)))))),
        h('tbody',indices.slice(0,limit).map(j=>h('tr',{key:j},rows[j].map((v,i)=>i?h('td',v):h('th',{scope:'row'},v)))))
      ])
    ]);
  };
}};
function reportTable(caption,headers,rows,limit){
  return h(ReportTable,{key:JSON.stringify([caption,headers]),caption,headers,rows,limit});
}
const demoSite=!!window.SpudDemo;
const disconnected=ref(''),notice=ref(''),launcherWarning=ref('');
let prefix,canLaunch=false;
async function request(path,data,token,signal){
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  let res;
  try{res=await fetch(path,{method:'POST',headers,signal,body:JSON.stringify(data)})}
  catch{throw Error('The local server is unreachable. Restart SpudCode if it stopped.')}
  if(path==='/bootstrap'&&location.hostname==='spudcode.local'&&res.headers.get('X-SpudCode-Launcher')!=='current')
    launcherWarning.value='The HTTPS launcher changed. Finish active tasks, run npm run local:restart and reopen the site.';
  const value=await res.json();
  if(!res.ok){
    if(res.status===403)disconnected.value=value.error;
    throw Error(value.error||'Request failed');
  }
  return value;
}
async function connect(){
  const [,token='',setup]=location.hash.match(/^#([0-9a-f]{64})(?:\/(models|openrouter))?$/)||[];
  if(token){
    history.replaceState(null,'',location.pathname+(setup?'#/settings/models'+(setup==='openrouter'?'?service=openrouter':''):''));
  }
  try{
    const access=await request('/bootstrap',{},token);
    prefix=access.prefix;canLaunch=access.canLaunch;
    about.value=await api('about');
  }catch(e){disconnected.value=e.message}
}
function reconnect(){
  return panel('Reconnect to SpudCode',[
    h('p',disconnected.value),
    h('p',canLaunch?'Open a new workspace tab in your default browser. Then retry this tab in the same browser profile. Allow cookies for this local address.':'Use the original launch link in this browser profile. If it expired, restart SpudCode for a new link.'),
    canLaunch?button('Open connected tab',async()=>{
      try{await request('/reconnect',{});notice.value='Check your default browser for the new tab.'}
      catch(e){notice.value='Automatic launch unavailable. '+e.message}
    }):null,button('Retry this tab',()=>location.reload(),false,'usa-button--outline'),
    h('p',{role:'status'},notice.value)
  ]);
}
const {formControl,toolPanel,actionButton,choice,dialogFrame,button,feedback,modal,disclosure,density}=SpudUI.components(Vue);
async function api(name,data={}){
  if(demoSite)return window.SpudDemo(name,data);
  return request(prefix+name,data);
}
let fileRequest=null;
const pages={},route=ref(''),about=ref({licenses:{}});
const destination=Vue.shallowRef(routes.parse(location.hash,demoSite));
const go=(name,query)=>{location.hash=routes.format(name,query)};
const routeParams=()=>routes.parse(location.hash,demoSite).params;
function rememberFilters(fields,keep=[]){
  const params=routeParams(),defaults=Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value]));
  for(const [k,f] of Object.entries(fields)){
    if(Object.hasOwn(params,k))f.value=typeof f.value==='boolean'?params[k]==='true':params[k];
  }
  Vue.watch(Object.values(fields),()=>{
    const current=routes.parse(location.hash,demoSite);
    if(destination.value.key!==current.key)return;
    const q={...current.params};
    for(const [k,f] of Object.entries(fields)){
      if(f.value===defaults[k]&&!keep.includes(k)||typeof f.value==='string'&&(f.value.includes('\\')||f.value.startsWith('/')||/^[a-z]:/i.test(f.value)))delete q[k];
      else q[k]=f.value;
    }
    history.replaceState(null,'',routes.format(current.path,q));
  });
}
pages.missing=()=>panel('Destination unavailable',[h('p','Check the link or open it in the installation that recorded it.'),link('projects','All projects')]);
const link=(id,title,current=location.hash==='#/'+id)=>h('a',{href:'#/'+id,'aria-current':current?'page':undefined},title);
const infoTip=(label,text)=>h('span',{
  onVnodeMounted:v=>v.el.append(sessionTrace.infoTip(label,text)),
  onVnodeBeforeUnmount:v=>v.el.firstChild?.dismiss()
});
const panel=(title,children)=>h('main',{id:'main',tabindex:-1,class:'wrap panel'},[h('h1',{class:['Projects','Session viewer','Background jobs','Project files'].includes(title)?'visuallyHidden':''},title),...children]);
const credits=[
 ['SmallCode · Doorman11991','SpudCode is a fork of SmallCode (MIT), imported at 51d0cf2. The agent still uses its tool-call extraction, exact text edits, quality monitor, progress tracking and short skill guides. The reference CLI, session helpers, benchmark history and tests remain for comparison. SpudCode adds its own project model, Docker workflow and Vue workspace.'],
 ['Itsy · jukefr','Itsy inspired clearer feedback when a patch misses, a follow-up when the model promises an edit and stops, and ways to cut down on repeated reads and checks.','https://github.com/jukefr/itsy'],
 ['SmallCode · ghtkuhn','Inspired checking JavaScript syntax before replacing a working file and recognizing Qwen’s XML-style tool calls.','https://github.com/ghtkuhn/smallcode'],
 ['SmallCode · mebassett','Inspired giving the model a short correction when every tool call is invalid. The full exchange stays in the recording.','https://github.com/mebassett/smallcode'],
 ['SmallCode · fredespi','Inspired paging through very long lines and keeping enough text to catch longer repetitions.','https://github.com/fredespi/smallcode'],
 ['SmallCode · rancidone','Inspired recovering file writes when the model forgets to escape quotation marks in the source code.','https://github.com/rancidone/smallcode'],
 ['Data Applet libraries','Papa Parse and SheetJS handle spreadsheets. Chart.js draws charts. simple-statistics, ml-regression-multivariate-linear and sql.js provide statistics, modeling and SQLite queries. The local bundle includes license notices.'],
 ['Vue · Evan You and contributors','The offline Vue 3 runtime renders this application. MIT license.'],
 ['Material Icons','Google Material Design icons used in alerts and accordions. Apache License 2.0.'],
 ['U.S. Web Design System','USWDS provides the form styles, buttons and typography. The project is independent and has no agency affiliation.'],
 ['Source Sans Pro · Adobe Systems','Regular and bold web fonts, distributed under the SIL Open Font License 1.1.'],
 ['Merriweather · Sorkin Type Co','Bold heading font distributed under the SIL Open Font License 1.1.']
];
pages.credits=()=>panel('Credits',[
  h('p','SpudCode is developed by Matthew Martin. Thank you to the authors whose work shaped it.'),
  ...[...credits,...(demoSite?[]:[['smol-toml · Squirrel Chat and contributors','The installed app reads managed profiles with this BSD-3-Clause runtime library.']])].map(([name,text,url])=>h('section',{class:'credit'},[h('h2',url?h('a',{href:url},name):name),h('p',text)])),
  link('licenses','Read the license notices')]);
const terms={'Material Icons':'Apache License 2.0',SpudCode:'MIT',SmallCode:'MIT',Vue:'MIT',USWDS:'Public domain / CC0-1.0 · see exceptions',
  'SIL Open Font License':'OFL-1.1 · Source Sans Pro and Merriweather','smol-toml':'BSD-3-Clause'};
const context=ref({});
const refreshContext=()=>api('state',{after:Number.MAX_SAFE_INTEGER}).then(s=>context.value=s).catch(()=>{});
pages.licenses={setup(){
  const selected=ref('');
  return ()=>panel('Licenses',[
    ...Object.keys(about.value.licenses).map(k=>h('div',{class:'credit'},[
      button(k,()=>selected.value=k,false,'usa-button--unstyled'),h('span',{class:'term'},terms[k])
    ])),
    selected.value?dialogFrame(selected.value,[
      button('Close license',e=>e.target.closest('dialog').close()),h('h2',selected.value),h('pre',about.value.licenses[selected.value])
    ],{close:()=>selected.value=''}):null
  ]);
}};
const displayDelay=ref(1500);
async function mount(){
  if(!demoSite)await connect();
  const provider=pages.models;
  pages.models={setup(){
    const tab=Vue.computed(()=>routes.settings[destination.value.tab]),notice=ref('');
    Vue.watch(tab,()=>notice.value='');
    return ()=>h('div',{class:'wrap preferences'},[
      h('aside',[h('h1','Settings'),h('nav',{'aria-label':'Settings'},Object.entries(routes.settings)
        .filter(([id])=>demoSite?['models','playback','privacy'].includes(id):!['commands','guidance'].includes(id))
        .map(([id,name])=>h('a',{href:'#/settings/'+id,'aria-current':(destination.value.tab===id||['commands','guidance'].includes(destination.value.tab)&&id==='harness')?'page':undefined},demoSite&&id==='models'?'Models':name))) ]),
      tab.value==='Providers'?h(provider):tab.value==='Model tuning'?panel('Model tuning',[
        h(ProfilePicker,{scope:'sampling',key:'sampling'})
      ]):tab.value==='Workflows'?panel('Workflows',[
        h('label',['Current workspace workflow ',formControl('select',{value:context.value.strategy,disabled:context.value.busy,onChange:async e=>{
          try{await api('strategy',{strategy:e.target.value,name:context.value.name,active:context.value.active});notice.value='Workflow updated.'}
          catch(err){notice.value=err.message}finally{await refreshContext()}
        }},[h('option',{value:'guided'},'Guided checks'),context.value.tdd?h('option',{value:'tdd'},'Test first'):null,
          context.value.investigate?h('option',{value:'investigate'},'Investigate'):null])]),
        h('p',{role:'status'},notice.value),
        h('h2','Guided checks'),h('p','Implement → check layout → check syntax → run tests. Automated gates depend on the template and sandbox.'),
        h('h2','Test first'),h('p','Write a failing test → implement → pass → refactor. Availability depends on the project.'),
        h('h2','Investigate'),h('p','Inspect files → collect evidence → report findings. The agent cannot save edits.'),
        link('help/checks','How checks and DAGs work')
      ]):['Guidance','Command tools','Harness'].includes(tab.value)?panel('Harness',[
        context.value.mode==='sandbox'&&!context.value.chat?h('label',['Workspace command tools ',formControl('select',{
          value:context.value.shell,disabled:context.value.busy,onChange:async e=>{
            try{await api('shell',{name:context.value.name,shell:e.target.value});notice.value='Command tools updated.'}
            catch(err){notice.value=err.message}finally{await refreshContext()}
          }
        },commandOptions(context.value.shell).map(([id,title])=>h('option',{value:id},title)))]):
          h('p','Available tools depend on the project and workflow.'),
        h('p',{role:'status'},notice.value),
        h(ProfilePicker,{scope:'harness',key:'harness'}),
        context.value.profiles?.canTune?h(ModelSearch,{key:JSON.stringify([context.value.model,context.value.provider,context.value.endpoint])}):null,
        h('p',['Project-specific instructions live in ',context.value.name?link('projects/'+encodeURIComponent(context.value.name)+'?tab=instructions',context.value.name):link('projects','Projects'),'.']),
        link('analytics/shells','Compare command benchmarks')
      ]):tab.value==='Playback'?panel('Playback',[
        h('label',['Demo step delay ',formControl('select',{value:displayDelay.value,onChange:e=>displayDelay.value=Number(e.target.value)},
          [750,1500,3000,5000].map(ms=>h('option',{value:ms},ms/1000+' seconds')))]),
        h('p','Applies to benchmark playback and Eliza for this tab. Live inference runs at provider speed.')
      ]):panel('Privacy',[
        h('p',demoSite?'Named demo conversations and files stay in this browser. Use fictional examples.':'Named conversations and files are stored in your local project library.'),
        demoSite?button('Reset demo projects',async()=>{
          if(!await SpudUI.decide({title:'Reset demo projects?',message:'This removes all demo projects and their conversations from this browser.',action:'Reset projects'}))return;
          try{await api('reset')}catch(e){notice.value=e.message}
        },false,'usa-button--outline'):null,
        feedback(notice.value),
        h('p','X-ray can include private prompts, code, tool arguments and command output. Review before sharing. OpenRouter is opt-in and sends conversation and tool data to external providers.')
      ])
    ]);
  }};
  const routeKey=ref('');
  let navigation=0;
  const group=ref(''),mobile=ref(false);
  function collapse(){group.value='';mobile.value=false}
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.mainNav'))collapse()});
  function mainNav(){
    const item=(id,title)=>pages[id]?link(id==='files'&&(destination.value.project||context.value.name)?routes.filePath(destination.value.project||context.value.name):id,title,route.value===id):null;
    const section=(id,title,links)=>{
      const open=group.value===id;
      return h('div',{class:['navGroup',{open}],onFocusout:e=>{
        if(group.value===id&&!e.currentTarget.contains(e.relatedTarget))group.value='';
      },onKeydown:e=>{
        if(!['ArrowDown','ArrowUp'].includes(e.key))return;
        e.preventDefault();
        const el=e.currentTarget;
        group.value=id;
        nextTick(()=>{
          const items=[...el.querySelectorAll('.navChoices a')],i=items.indexOf(document.activeElement);
          const next=e.key==='ArrowDown'?i+1:i<=0?items.length-1:i-1;
          items[next%items.length]?.focus();
        });
      }},[item(id,title),
        actionButton(h('span',{'aria-hidden':'true',class:'navChevron'}),()=>group.value=open?'':id,{class:'navToggle','aria-label':title+' menu','aria-expanded':open,'aria-controls':'nav-'+id}),
        h('div',{class:'navChoices',id:'nav-'+id,hidden:!open},open?links:[])
      ]);
    };
    return h('nav',{'aria-label':'Main',class:'mainNav',
      onFocusout:e=>{if(!e.currentTarget.contains(e.relatedTarget))collapse()},
      onKeydown:e=>{if(e.key==='Escape'){
        e.preventDefault();
        e.currentTarget.querySelector('[aria-controls="nav-'+(group.value||'all')+'"]')?.focus();
        if(group.value)group.value='';else collapse();
      }},
      onClick:e=>{if(e.target.closest('a'))collapse()}
    },h('div',{class:'wrap'},[
      actionButton('Menu',()=>{mobile.value=!mobile.value;group.value=''},{class:'mobileNav','aria-controls':'nav-all','aria-expanded':mobile.value}),
      h('div',{id:'nav-all',class:['navLinks',{expanded:mobile.value}]},[
        item('home','Home'),section('projects','Projects',[link('projects','All projects'),demoSite?null:link('projects?create=1','New project'),item('viewer','Session viewer'),item('jobs','Jobs')]),
        item('workspace','Workspace'),item('files','Files'),
        section('bench','Benchmarks',[demoSite?null:link('studio','Benchmark Studio'),link('bench','Benchmark Runs'),demoSite?null:link('bench/new','New Benchmark Run'),link('analytics/compare','Compare runs')]),
        item('analytics','Analytics'),item('gallery','Gallery'),item('models','Settings'),item('help','Help')
      ])
    ]));
  }
  async function sync(event){
    collapse();
    const ticket=++navigation,hash=location.hash;
    const next=routes.parse(hash,demoSite);
    if(next.page==='viewer'&&next.kind){
      const previous=event?.oldURL&&new URL(event.oldURL).hash;
      const source=routes.parse(previous||'',demoSite);
      const saved=history.state?.returnRoute;
      const back=saved||(['bench','analytics','jobs','projects'].includes(source.page)?previous:
        source.key===next.key?destination.value.returnRoute:null);
      if(back&&['bench','analytics','jobs','projects'].includes(routes.parse(back,demoSite).page)){
        next.returnRoute=back;
        history.replaceState({returnRoute:back},'',hash);
      }
    }
    let page=next.page;
    if(page==='workspace'&&next.target&&!disconnected.value){
      await refreshContext();
      if(ticket!==navigation||hash!==location.hash)return;
      if(routes.identity(context.value)!==routes.identity(next.target))page='session';
    }else if(!disconnected.value)refreshContext();
    const key=page==='models'?page:page==='viewer'||page==='files'?next.key:ticket;
    const changed=routeKey.value!==key||route.value!==page;
    destination.value=next;
    route.value=page;
    routeKey.value=key;
    if(changed)window.scrollTo(0,0);
  }
  await sync();
  addEventListener('hashchange',sync);
  if(demoSite)api('about').then(v=>about.value=v).catch(e=>about.value={hash:e.message,licenses:{}});
  function projectContext(){
    const d=destination.value;
    // A historical session or file tree can belong to a different project
    // from the one currently receiving prompts on this server.
    const name=d.page==='files'?d.project||context.value.name:
      d.page==='workspace'?d.target?.name||(!d.target&&context.value.name):
      d.page==='viewer'?d.target?.name||d.project:undefined;
    return name?h('a',{class:'projectContext',href:'#/projects/'+encodeURIComponent(name)},'Project · '+name):null;
  }
  createApp({setup(){return ()=>disconnected.value?reconnect():[
    h('header',h('div',{class:'wrap row'},[
      h('a',{class:'skip',href:'#main',onClick:e=>{
        e.preventDefault();
        const target=document.querySelector('main #task')||document.querySelector('main');
        if(!target)return;
        target.focus();target.scrollIntoView({block:'nearest'});
      }},'Skip to main content'),
      h('a',{class:'brand',href:demoSite?'./':'https://github.com/matthewdeanmartin/spudcode'},'🥔 SpudCode'),projectContext(),
      h('span',{class:'subtitle'},demoSite?'Interactive demo':'Local coding assistant')
    ])),
    mainNav(),
    launcherWarning.value?feedback(launcherWarning.value,'warning'):null,
    h(pages[route.value],{key:routeKey.value}),
    h('footer',h('div',{class:'wrap'},[
      h('span',[h('a',{href:'https://github.com/matthewdeanmartin/spudcode'},'SpudCode'),' · ',
        /^[a-f0-9]{40}$/.test(about.value.hash)?h('a',{href:'https://github.com/matthewdeanmartin/spudcode/commit/'+about.value.hash,title:about.value.hash},about.value.hash.slice(0,10)):about.value.hash||'…']),
      link('credits','Credits'),link('licenses','Licenses')
    ]))
  ]}}).mount('#app');
}
