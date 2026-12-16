'use strict';
const {h,createApp,ref,nextTick,onMounted,onUnmounted}=Vue;
const demoSite=!!window.SpudDemo;
const key=demoSite?'':(/^#[0-9a-f]{64}$/.test(location.hash)?location.hash.slice(1):sessionStorage.getItem('spud'));
if(!demoSite&&key){
  sessionStorage.setItem('spud',key);
  if(location.hash==='#'+key)history.replaceState(null,'',location.pathname);
}
const button=(title,onClick,disabled=false,cls='')=>h('button',{type:'button',onClick,disabled,class:['usa-button',cls]},title);
async function api(name,data={}){
  if(demoSite)return window.SpudDemo(name,data);
  const res=await fetch('/'+name,{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)});
  const value=await res.json();
  if(!res.ok)throw Error(value.error||'Request failed');
  return value;
}
let fileRequest=null;
const pages={},route=ref(''),about=ref({licenses:{}});
const go=name=>location.hash='/'+name;
const link=(id,title)=>h('a',{href:'#/'+id,'aria-current':route.value===id?'page':undefined},title);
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
pages.licenses=()=>panel('Licenses',Object.entries(about.value.licenses).map(([k,v])=>h('details',{class:'credit'},[h('summary',[k,h('span',{class:'term'},terms[k])]),h('pre',v)])));
const displayDelay=ref(1500);
function mount(){
  const provider=pages.models;
  pages.models={setup(){
    const tab=ref('Models');
    return ()=>h('div',{class:'wrap preferences'},[
      h('aside',[h('h1','Settings'),...['Models',...(demoSite?[]:['Guidance']),'Playback','Privacy'].map(name=>button(name,()=>tab.value=name,false,tab.value===name?'':'usa-button--unstyled'))]),
      tab.value==='Models'?h(provider):tab.value==='Guidance'?panel('Template guidance',[
        context.value.guidance?h('div',[
          h('label',[h('input',{type:'checkbox',checked:!!context.value.teach,disabled:context.value.busy,onChange:async e=>{
            try{await api('guidance',{enabled:e.target.checked,name:context.value.name})}catch(err){alert(err.message)}finally{refreshContext()}
          }}),' Add these instructions to model requests for this open project']),
          h('pre',context.value.guidance),
          h('p','Experimental. Reopening the project resets this choice to the startup setting.')
        ]):h('p','Open a template project first. Standalone conversations have no coding instructions.')
      ]):tab.value==='Playback'?panel('Playback',[
        h('label',['Demo step delay ',h('select',{value:displayDelay.value,onChange:e=>displayDelay.value=Number(e.target.value)},
          [750,1500,3000,5000].map(ms=>h('option',{value:ms},ms/1000+' seconds')))]),
        h('p','Applies to benchmark playback and Eliza for this tab. Live inference runs at provider speed.')
      ]):panel('Privacy',[
        h('p',demoSite?'Named demo conversations and files stay in this browser. Use fictional examples.':'Named conversations and files are stored in your local project library.'),
        h('p','X-ray can include private prompts, code, tool arguments and command output. Review before sharing. OpenRouter is reserved for explicit benchmark runs outside the app.')
      ])
    ]);
  }};
  const initial=demoSite?'home':'workspace';
  function sync(){
    const id=location.hash.slice(2);
    route.value=id==='settings'?'models':Object.hasOwn(pages,id)?id:initial;
    refreshContext();
    window.scrollTo(0,0);
  }
  sync();
  addEventListener('hashchange',sync);
  api('about').then(v=>about.value=v).catch(e=>about.value={hash:e.message,licenses:{}});
  createApp({setup(){return ()=>[
    h('header',h('div',{class:'wrap row'},[
      h('strong',{class:'brand'},'🥔 SpudCode'),h('div',{class:'identity'},[
        h('a',{href:'#/projects'},'Project · '+(context.value.name||'Choose project')),
        h('a',{href:'#/models'},'Model · '+(context.value.model||(demoSite?'Choose model':'Auto')))
      ]),h('span',{class:'subtitle'},demoSite?'Interactive demo':'Local coding assistant')
    ])),
    h('nav',{'aria-label':'Main'},h('div',{class:'wrap'},Object.entries({
      home:'Home',workspace:'Workspace',projects:'Projects',files:'Files',bench:'Benchmarks',models:'Settings'
    }).filter(([id])=>pages[id]).map(([id,title])=>link(id,title)))),
    ['workspace','files'].includes(route.value)?h('div',{class:'wrap crumbs','aria-label':'Breadcrumb'},[
        link(demoSite?'home':'projects',demoSite?'Demo home':'All projects'),demoSite?[' › ',link('projects','All projects')]:null,' › ',route.value==='files'?'Files':'Workspace'
      ]):null,
    h(pages[route.value],{key:route.value}),
    h('footer',h('div',{class:'wrap'},[
      h('span',{title:about.value.hash},'SpudCode · '+(about.value.hash||'…').slice(0,10)),
      link('credits','Credits'),link('licenses','Licenses')
    ]))
  ]}}).mount('#app');
}
