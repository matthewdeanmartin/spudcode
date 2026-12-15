'use strict';
const {h,ref,createApp,onMounted,onUnmounted}=Vue;
const button=(label,onClick,cls='usa-button',disabled=false)=>h('button',{type:'button',class:cls,onClick,disabled},label);
const key='spudcode.noticeboard.example.v1';
const kiosk={setup(){
  const title=ref(''),body=ref(''),name=ref(''),text=ref(''),warning=ref('');
  const posts=ref([{title:'Saturday seed swap',body:'Bring extra seeds to the library at noon.',comments:[]}]);
  const selected=ref(0);
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(saved)&&saved.length&&saved.every(p=>typeof p?.title==='string'&&typeof p.body==='string'&&Array.isArray(p.comments)&&p.comments.every(c=>typeof c?.name==='string'&&typeof c.text==='string')))posts.value=saved;
  }catch{warning.value='Storage unavailable. Changes may be temporary.'}
  function save(){
    try{localStorage.setItem(key,JSON.stringify(posts.value));warning.value='Saved on this browser.'}
    catch{warning.value='Could not save. Changes are temporary.'}
  }
  function publish(){
    if(!title.value.trim()||!body.value.trim())return;
    posts.value.unshift({title:title.value.trim(),body:body.value.trim(),comments:[]});
    selected.value=0;title.value=body.value='';save();
  }
  function comment(){
    if(!name.value.trim()||!text.value.trim())return;
    posts.value[selected.value].comments.push({name:name.value.trim(),text:text.value.trim()});
    name.value=text.value='';save();
  }
  const field=(label,v)=>h('label',[label,h('input',{value:v.value,maxlength:200,onInput:e=>v.value=e.target.value})]);
  return ()=>{
    const p=posts.value[selected.value];
    return h('div',{class:'board'},[
      h('div',{class:'spread'},[h('h2','Community board'),button('Reset demo',()=>{
        try{localStorage.removeItem(key);location.reload()}catch{warning.value='Storage unavailable.'}
      },'usa-button usa-button--unstyled')]),
      h('div',{class:'line'},[field('Post title',title),field('Post body',body),button('Publish',publish,'usa-button',!title.value.trim()||!body.value.trim())]),
      h('label',['Read a post',h('select',{value:selected.value,onChange:e=>selected.value=Number(e.target.value)},
        posts.value.map((post,i)=>h('option',{value:i},post.title)))]),
      h('article',[h('strong',p.title),h('p',p.body),...p.comments.map(c=>h('p',[h('b',c.name+' · '),c.text]))]),
      h('div',{class:'line'},[field('Your name',name),field('Comment',text),button('Reply',comment,'usa-button',!name.value.trim()||!text.value.trim())]),
      h('small',{role:'status'},warning.value||'Sample post included. Use fictional names.')
    ]);
  };
}};
function index(){const n=Number(location.hash.slice(1));return Number.isInteger(n)&&n>=1&&n<=slides.length?n-1:0}
createApp({setup(){
  const page=ref(index()),pick=ref(0);
  function show(i){if(i>=0&&i<slides.length)location.hash=String(i+1)}
  function sync(){page.value=index();pick.value=0;window.scrollTo(0,0);document.title=slides[page.value].title+' | SpudCode'}
  function keys(e){
    if(e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    const i={ArrowLeft:page.value-1,ArrowRight:page.value+1,Home:0,End:slides.length-1}[e.key];
    if(i!==undefined){e.preventDefault();show(i)}
  }
  onMounted(()=>{sync();window.addEventListener('hashchange',sync);window.addEventListener('keydown',keys)});
  onUnmounted(()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('keydown',keys)});
  return ()=>{
    const i=page.value,s=slides[i];
    const detail=s.kind==='kiosk'?h(kiosk):s.kind==='choice'?
      h('div',{class:'options'},[
        h('div',{class:'buttons'},s.rows.map(([label],n)=>h('button',{'aria-pressed':pick.value===n,onClick:()=>pick.value=n},label))),
        h('article',{'aria-live':'polite'},[h('h2',s.rows[pick.value][0]),h('p',s.rows[pick.value][1])])
      ]):h('div',{class:'rows'},s.rows.map(([heading,body],n)=>h('section',[
        h('span',{class:'number'},String(n+1).padStart(2,'0')),h('div',[h('h2',heading),h('p',body)])])));
    return [
      h('header',h('div',{class:'wrap spread'},[
        h('strong','🥔 SpudCode'),h('select',{'aria-label':'Contents',value:i,onChange:e=>{show(Number(e.target.value));e.target.blur()}},slides.map((item,n)=>h('option',{value:n},(n+1)+'  '+item.title)))
      ])),
      h('main',{class:'wrap '+(s.kind||''),key:i},[
        h('div',{class:'intro'},[h('div',{class:'eyebrow'},[h('span',{'aria-hidden':'true'},s.icon),s.section]),
          h('h1',{'aria-live':'polite'},s.title),h('p',s.intro)]),detail
      ]),
      h('footer',{class:'wrap'},[h('p',{class:'source'},s.note),
        h('div',{class:'spread'},[button('← Back',()=>show(i-1),'usa-button usa-button--outline',!i),
          h('div',{class:'counter'},[h('strong',(i+1)+' / '+slides.length),h('progress',{value:i+1,max:slides.length})]),
          button(i===slides.length-1?'Restart':'Next →',()=>show((i+1)%slides.length))])])
    ];
  };
}}).mount('#deck');
