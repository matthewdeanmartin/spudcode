'use strict';
// Compile references against the supplied text snapshot only. No host resolution,
// npm imports, plugins from the project, or requests to a model.
const path=require('node:path').posix;
const {parse,serialize}=require('parse5');
const {build}=require('esbuild');
function lookup(files,base,ref){
  const name=path.join(path.dirname(base),ref.split(/[?#]/)[0]);
  if(!Object.hasOwn(files,name))throw Error('Missing local resource: '+ref.slice(0,160));
  return name;
}
async function moduleText(files,source){
  const result=await build({stdin:{contents:source,sourcefile:'index.html',loader:'js'},
    bundle:true,format:'esm',platform:'browser',write:false,logLevel:'silent',target:'es2022',
    plugins:[{name:'snapshot',setup(api){
      api.onResolve({filter:/.*/},args=>{
        if(!/^\.\.?\//.test(args.path))throw Error('Use relative imports for local modules');
        return {path:lookup(files,args.importer||'index.html',args.path),namespace:'snapshot'};
      });
      api.onLoad({filter:/.*/,namespace:'snapshot'},args=>({contents:files[args.path],loader:args.path.endsWith('.json')?'json':'js'}));
    }}]});
  return result.outputFiles[0].text;
}
async function site(files,debug=false){
  files=require('./data-vendor').resources(files);
  const doc=parse(files['index.html']);
  let count=0,body;
  const deferred=[];
  async function visit(node){
    if(node.tagName==='body')body=node;
    const attr=k=>node.attrs?.find(a=>a.name===k)?.value;
    const inline=(tag,text,attrs=[])=>{
      node.nodeName=node.tagName=tag;
      node.attrs=attrs;
      node.childNodes=[{nodeName:'#text',value:text,parentNode:node}];
    };
    if(node.tagName==='link'&&attr('rel')?.toLowerCase()==='stylesheet'){
      const css=files[lookup(files,'index.html',attr('href')||'')];
      inline('style',css.replace(/<\/style/gi,'<\\/style'));
    }
    if(node.tagName==='script'&&(attr('src')!=null||attr('type')==='module')){
      if(++count>32)throw Error('Too many scripts for a standalone preview');
      const ref=attr('src'),module=attr('type')==='module';
      const text=ref!=null?files[lookup(files,'index.html',ref)]:(node.childNodes[0]?.value||'');
      const js=module?await moduleText(files,ref?'import '+JSON.stringify('./'+lookup(files,'index.html',ref)):text):text;
      // Inline classic scripts ignore the defer attribute. Append these after
      // the body content so DOM lookups see the same elements as before.
      if(!module&&attr('defer')!=null)deferred.push(node);
      const tagSource=debug&&!module&&['app.js','./app.js'].includes(ref)?'\n//# sourceURL=spud-app.js\n':'';
      inline('script',js.replace(/<\/script/gi,'<\\/script')+tagSource,node.attrs.filter(a=>!['src','integrity'].includes(a.name)));
    }
    for(const child of node.childNodes||[])await visit(child);
  }
  await visit(doc);
  if(body)for(const node of deferred){
    node.parentNode.childNodes=node.parentNode.childNodes.filter(child=>child!==node);
    node.parentNode=body;
    body.childNodes.push(node);
  }
  return serialize(doc);
}
// Previews are distinct from exported HTML. Diagnostics only reach the embedding
// page as text. The response's sandbox policy assigns an opaque security origin.
function instrumentPreview(inspect,refs){
  const errors=[],log=console.error.bind(console);
  console.error=(...args)=>{
    if(errors.length<8)errors.push(args.map(a=>String(a).slice(0,100)).join(' ').slice(0,180));
    log(...args);
  };
  window.previewErrors=errors;
  let recording=false;
  addEventListener('message',e=>{
    if(e.source===parent&&typeof e.data?.recordSteps==='boolean')recording=e.data.recordSteps;
  });
  const send=step=>{if(recording&&step.length<=300)parent.postMessage({step},'*')};
  addEventListener('click',e=>{
    const link=e.target.closest?.('a[download]');
    if(link){
      window.lastDownload=link.download;
      send('!download='+link.download);return;
    }
    const node=e.target.closest?.('button,input[type=submit],input[type=button]');
    if(e.isTrusted&&node?.id)send(node.id);
  },true);
  addEventListener('change',e=>{
    const n=e.target;
    if(!e.isTrusted||!n.id||!n.matches('input,textarea,select')||n.type==='password')return;
    if(n.type==='file')send('@'+n.id+'=column\nexample');
    else send(n.id+'='+(/^(checkbox|radio)$/.test(n.type)?n.checked:n.value));
  },true);
  for(const type of ['error','unhandledrejection'])addEventListener(type,e=>{
    const where=e.filename?.endsWith('spud-app.js')?'app.js:'+e.lineno+':'+e.colno+' ':'';
    const text=String(e.message||e.reason||type);
    const info=/null|undefined/i.test(text)&&inspect({refs});
    parent.postMessage({previewError:(where+text+(info?' · '+info:'')).slice(0,500)},'*');
  });
  addEventListener('load',()=>setTimeout(()=>{
    const issues=new Set(),ids=new Set();
    for(const el of document.querySelectorAll('[id]')){
      if(el.id&&ids.has(el.id))issues.add('Duplicate #'+el.id);
      ids.add(el.id);
    }
    for(const label of document.querySelectorAll('label[for]')){
      if(!label.control)issues.add('Label for "'+label.htmlFor+'" has no matching control');
    }
    const text=document.body.innerText.trim()||(document.querySelector('canvas,img,svg,input')?'Visual content':'');
    parent.postMessage({previewReady:text.slice(0,500),domIssues:[...issues].slice(0,5).join('. ').slice(0,400)},'*');
  },80));
}
// Replay only public input inside the sandbox. User uploads never cross the frame boundary.
function loadExample({sample,example}){
  const field=id=>document.getElementById(id);
  if(sample){
    const transfer=new DataTransfer();
    transfer.items.add(new File([sample],'example.csv',{type:'text/csv'}));
    field('file').files=transfer.files;
    field('file').dispatchEvent(new Event('change',{bubbles:true}));
  }else for(const {id,value} of example.actions){
    const input=field(id);
    if(!input)throw Error('Missing example control #'+id);
    if(value===undefined)input.click();
    else{
      input.value=value;
      for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}));
    }
  }
}
function preview(html,actions,source='',gallery){
  const {references,inspect}=require('./dom-evidence');
  const refs=JSON.stringify(references(source)).replaceAll('<','\\u003c');
  const instrument='<script>('+instrumentPreview.toString()+')('+inspect.toString()+','+refs+')</script>';
  let extra='';
  if(gallery){
    const {sample,example}=require('../../bench/office/web/gallery').lookup(gallery);
    const data=JSON.stringify({sample,example}).replaceAll('<','\\u003c');
    extra='<script>addEventListener("load",()=>setTimeout(()=>('+loadExample+')('+data+'),0))</script>';
  }
  if(actions!==undefined){
    require('./expectations').validate('actions',actions);
    const data=JSON.stringify(actions).replaceAll('<','\\u003c');
    extra='<script>addEventListener("load",async()=>{const r=await ('+require('./site-probe').toString()+')('+data+','+inspect.toString()+');parent.postMessage({interaction:r.text,ok:r.ok},"*")})</script>';
  }
  return html.replace(/<head[^>]*>/i,head=>head+instrument+extra);
}
// The downloaded form has no dependency on SpudCode. Keep generated JavaScript
// in a worker, and reuse the renderer and field contract used by the grader.
function interactive(files,staticOnly,initial){
  let form,fields,output,input;
  try{
    if(staticOnly){
      render(files,true);
      form=document.createElement('form');
      input=document.createElement('textarea');
      input.setAttribute('aria-label','Input as JSON');
      input.value=JSON.stringify(initial);
      const button=document.createElement('button');
      button.textContent='Run app';
      output=document.createElement('output');
      form.append(input,button,output);
      document.body.append(form);
    }else{
      ({form,fields,output}=render(files));
      fields.forEach((field,i)=>field.value=initial[i]);
    }
  }catch(e){document.body.append(e.message);return}
  const code='"use strict";\n'+files['app.js']+'\nonmessage=e=>postMessage(main(e.data));';
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  let worker,timer;
  function finish(text){
    clearTimeout(timer);
    worker?.terminate();
    output.textContent=text;
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    finish('Running…');
    try{
      const data=staticOnly?JSON.parse(input.value):fields.map(f=>f.valueAsNumber);
      worker=new Worker(url);
      worker.onmessage=e=>finish(JSON.stringify(e.data));
      worker.onerror=e=>finish(e.message||'Calculation failed');
      timer=setTimeout(()=>finish('Calculation timed out'),10000);
      worker.postMessage(data);
    }catch(e){finish(e.message)}
  });
}
function standalone(a){
  const render=require('../../ui/applet-render');
  const app=require('../../ui/applets').create(a.task,a.target,a.files,a.spec);
  const args=JSON.stringify([a.files,a.target==='web',app.examples[0][0]]).replaceAll('<','\\u003c');
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; worker-src blob:; form-action \'none\'; base-uri \'none\'">'+
    '<title>Browser app</title><body><script>'+render+'\n('+interactive+')(...'+args+');</script>';
}
module.exports={site,preview,standalone};
