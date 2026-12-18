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
async function site(files){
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
      inline('script',js.replace(/<\/script/gi,'<\\/script'),node.attrs.filter(a=>!['src','integrity'].includes(a.name)));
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
const instrument='<script>for(const type of ["error","unhandledrejection"])addEventListener(type,e=>parent.postMessage({previewError:String(e.message||e.reason||type).slice(0,500)},"*"));addEventListener("load",()=>setTimeout(()=>parent.postMessage({previewReady:(document.body.innerText.trim()||(document.querySelector("canvas,img,svg,input")?"Visual content":"")).slice(0,500)},"*"),80))</script>';
function preview(html){
  return html.replace(/<head[^>]*>/i,head=>head+instrument);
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
    }else ({form,fields,output}=render(files));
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
