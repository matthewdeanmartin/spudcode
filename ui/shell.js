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
          h('button',{type:'button',title:'Sort by '+title+' · ascending, descending, original order',
            onClick:()=>sort.value=sorter.next(sort.value,i)},title))))),
        h('tbody',indices.slice(0,limit).map(j=>h('tr',{key:j},rows[j].map((v,i)=>i?h('td',v):h('th',{scope:'row'},v)))))
      ])
    ]);
  };
}};
function reportTable(caption,headers,rows,limit){
  return h(ReportTable,{key:JSON.stringify([caption,headers]),caption,headers,rows,limit});
}
const demoSite=!!window.SpudDemo;
const disconnected=ref(''),notice=ref('');
let prefix,canLaunch=false;
async function request(path,data,token){
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  let res;
  try{res=await fetch(path,{method:'POST',headers,body:JSON.stringify(data)})}
  catch{throw Error('The local server is unreachable. Restart SpudCode if it stopped.')}
  const value=await res.json();
  if(!res.ok){
    if(res.status===403)disconnected.value=value.error;
    throw Error(value.error||'Request failed');
  }
  return value;
}
async function connect(){
  const token=/^#[0-9a-f]{64}$/.test(location.hash)?location.hash.slice(1):'';
  if(token)history.replaceState(null,'',location.pathname);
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
const button=(title,onClick,disabled=false,cls='')=>h('button',{type:'button',onClick,disabled,class:['usa-button',cls]},title);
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
const link=(id,title)=>h('a',{href:'#/'+id,'aria-current':location.hash==='#/'+id||route.value===id?'page':undefined},title);
const panel=(title,children)=>h('main',{class:'wrap panel'},[h('h1',title),...children]);
const credits=[
 ['SmallCode · Doorman11991','SpudCode is a fork of SmallCode (MIT), imported at 51d0cf2. The agent still uses its tool-call extraction, exact text edits, quality monitor, progress tracking and short skill guides. The reference CLI, session helpers, benchmark history and tests remain for comparison. SpudCode adds its own project model, Docker workflow and Vue workspace.'],
 ['Vue · Evan You and contributors','The offline Vue 3 runtime renders this application. MIT license.'],
 ['U.S. Web Design System','USWDS provides the form styles, buttons and typography. The project is independent and has no agency affiliation.'],
 ['Source Sans Pro · Adobe Systems','Regular and bold web fonts, distributed under the SIL Open Font License 1.1.'],
 ['Merriweather · Sorkin Type Co','Bold heading font distributed under the SIL Open Font License 1.1.']
];
pages.credits=()=>panel('Credits',[
  h('p','SpudCode is developed by Matthew Martin. Thank you to the authors whose work ships with it.'),
  ...[...credits,...(demoSite?[]:[['smol-toml · Squirrel Chat and contributors','The installed app reads managed profiles with this BSD-3-Clause runtime library.']])].map(([name,text])=>h('section',{class:'credit'},[h('h2',name),h('p',text)])),
  link('licenses','Read the license notices')]);
const terms={SpudCode:'MIT',SmallCode:'MIT',Vue:'MIT',USWDS:'Public domain / CC0-1.0 · see exceptions',
  'SIL Open Font License':'OFL-1.1 · Source Sans Pro and Merriweather','smol-toml':'BSD-3-Clause'};
const context=ref({});
const refreshContext=()=>api('state',{after:Number.MAX_SAFE_INTEGER}).then(s=>context.value=s).catch(()=>{});
pages.licenses={setup(){
  const selected=ref('');
  return ()=>panel('Licenses',[
    ...Object.keys(about.value.licenses).map(k=>h('div',{class:'credit'},[
      button(k,()=>selected.value=k,false,'usa-button--unstyled'),h('span',{class:'term'},terms[k])
    ])),
    selected.value?h('dialog',{onVnodeMounted:v=>v.el.showModal(),onClose:()=>selected.value=''},[
      button('Close license',e=>e.target.closest('dialog').close()),h('h2',selected.value),h('pre',about.value.licenses[selected.value])
    ]):null
  ]);
}};
const displayDelay=ref(1500);
async function mount(){
  if(!demoSite)await connect();
  const provider=pages.models;
  pages.models={setup(){
    const tab=Vue.computed(()=>routes.settings[destination.value.tab]),notice=ref('');
    return ()=>h('div',{class:'wrap preferences'},[
      h('aside',[h('h1','Settings'),...['Models',...(demoSite?[]:['Command tools','Guidance']),'Playback','Privacy'].map(name=>button(name,()=>go('settings/'+Object.keys(routes.settings).find(key=>routes.settings[key]===name)),false,tab.value===name?'':'usa-button--unstyled'))]),
      tab.value==='Models'?h(provider):tab.value==='Guidance'?panel('Template guidance',[
        h('label',[h('input',{type:'checkbox',checked:!!context.value.adaptive,disabled:context.value.busy,onChange:async e=>{
          try{await api('batching',{enabled:e.target.checked,name:context.value.name})}catch(err){alert(err.message)}finally{refreshContext()}
        }}),' Adaptive tool batching for this workspace']),
        h('p','After a failure, keep read-only probes and return the results before more edits or execution. A profile can save this choice across projects.'),
        context.value.guidance?h('div',[
          h('label',[h('input',{type:'checkbox',checked:!!context.value.teach,disabled:context.value.busy,onChange:async e=>{
            try{await api('guidance',{enabled:e.target.checked,name:context.value.name})}catch(err){alert(err.message)}finally{refreshContext()}
          }}),' Add these instructions to model requests for this open project']),
          h('pre',context.value.guidance),
          h('p','Save this choice in Models → Tuning profiles to reuse it.')
        ]):h('p','Open a template project first. Standalone conversations have no coding instructions.')
      ]):tab.value==='Command tools'?panel('Command tools',[
        h('p','Choose the command interpreters offered to the model in Docker. File tools and test gates stay available. Structured tools only also hides the direct file runner. Save a combination in Models → Tuning profiles.'),
        context.value.mode==='sandbox'?h('div',[
          h('label',['Command tools ',h('select',{'aria-label':'Command tools',class:'usa-select',disabled:context.value.busy,value:context.value.shell||'auto',
            onChange:async e=>{
              try{await api('shell',{name:context.value.name,shell:e.target.value});notice.value='Updated for future turns and new projects on this server.'}
              catch(err){notice.value=err.message}
              finally{await refreshContext();e.target.value=context.value.shell||'auto'}
            }},commandOptions(context.value.shell).map(([id,title])=>h('option',{value:id},title)))]),
          h('p',{role:'status'},notice.value),
          h('p','Automatic chooses PowerShell for PowerShell projects and Bash elsewhere. The selection lasts until this server restarts. Set SPUD_SHELL to change the startup choice.'),
          h('p','Every command starts in a fresh Linux copy at /tmp/project. Even cd lasts only one call. PowerShell runs in the automation container. This selection guides the bot. Programs can still start other processes inside Docker.'),
          link('analytics/shells','Compare command benchmarks')
        ]):h('p','Start the installed app in sandbox mode to run command tools. No commands run on the host.')
      ]):tab.value==='Playback'?panel('Playback',[
        h('label',['Demo step delay ',h('select',{value:displayDelay.value,onChange:e=>displayDelay.value=Number(e.target.value)},
          [750,1500,3000,5000].map(ms=>h('option',{value:ms},ms/1000+' seconds')))]),
        h('p','Applies to benchmark playback and Eliza for this tab. Live inference runs at provider speed.')
      ]):panel('Privacy',[
        h('p',demoSite?'Named demo conversations and files stay in this browser. Use fictional examples.':'Named conversations and files are stored in your local project library.'),
        h('p','X-ray can include private prompts, code, tool arguments and command output. Review before sharing. OpenRouter is opt-in and sends conversation and tool data to external providers.')
      ])
    ]);
  }};
  const routeKey=ref('');
  let navigation=0;
  async function sync(event){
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
  createApp({setup(){return ()=>disconnected.value?reconnect():[
    h('header',h('div',{class:'wrap row'},[
      h('strong',{class:'brand'},'🥔 SpudCode'),h('div',{class:'identity'},[
        h('a',{href:'#/projects'},'Project · '+(context.value.name||'Choose project')),
        h('a',{href:'#/models'},'Model · '+(context.value.model||(demoSite?'Choose model':'Auto')))
      ]),h('span',{class:'subtitle'},demoSite?'Interactive demo':'Local coding assistant')
    ])),
    h('nav',{'aria-label':'Main'},h('div',{class:'wrap'},Object.entries({
      home:'Home',workspace:'Workspace',projects:'Projects',files:'Files',viewer:'Session viewer',jobs:'Jobs',bench:'Benchmarks',analytics:'Analytics',models:'Settings'
    }).filter(([id])=>pages[id]).map(([id,title])=>link(id==='files'&&context.value.name?routes.filePath(context.value.name):id,title)))),
    ['workspace','files'].includes(route.value)?h('div',{class:'wrap crumbs','aria-label':'Breadcrumb'},[
        link(demoSite?'home':'projects',demoSite?'Demo home':'All projects'),demoSite?[' › ',link('projects','All projects')]:null,' › ',route.value==='files'?'Files':'Workspace'
      ]):null,
    h(pages[route.value],{key:routeKey.value}),
    h('footer',h('div',{class:'wrap'},[
      h('span',{title:about.value.hash},'SpudCode · '+(about.value.hash||'…').slice(0,10)),
      link('credits','Credits'),link('licenses','Licenses')
    ]))
  ]}}).mount('#app');
}
