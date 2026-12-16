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
function mount(){
  const initial=demoSite?'home':'workspace';
  function sync(){
    const id=location.hash.slice(2);
    route.value=Object.hasOwn(pages,id)?id:initial;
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
      home:'Home',workspace:'Workspace',projects:'Projects',files:'Files',bench:'Benchmarks',models:'Models'
    }).filter(([id])=>pages[id]).map(([id,title])=>link(id,title)))),
    h(pages[route.value],{key:route.value}),
    h('footer',h('div',{class:'wrap'},[
      h('span',{title:about.value.hash},'SpudCode · '+(about.value.hash||'…').slice(0,10)),
      link('credits','Credits'),link('licenses','Licenses')
    ]))
  ]}}).mount('#app');
}
