'use strict';
// The browser owns the project and Session. This server only brokers inference.
const fs=require('node:fs'),path=require('node:path');
const {listen,runner}=require('./applet-assets');
const {access}=require('./browser');
const {LocalModel}=require('./model');
// The tab can discover the catalog before choosing a paid model.
function browserRouter(router,id=router.status().model){
  router.ensure();
  return {provider:'openrouter',id,models:signal=>router.models(signal),forModel:model=>router.client(model)};
}
async function body(req){
  const parts=[];
  let size=0;
  for await(const part of req){
    size+=part.length;
    if(size>2097152)throw Error('Request too large');
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString());
}
function authenticated(handler){
  let auth;
  return async launch=>{
    const server=await listen(async(req,res)=>{
      const json=(status,value)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(value));
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
      try{
        if(req.headers.host!==new URL(server.origin).host||req.headers.origin&&req.headers.origin!==server.origin)return json(403,{error:'Invalid origin'});
        if(req.method==='GET'&&require('./handbook').matches(req.url))return require('./handbook').serve(req,res);
        if(req.method==='GET'&&req.url==='/favicon.ico')return res.writeHead(204).end();
        if(req.method==='GET')return await handler(req,res,json);
        if(await auth.authorize(req,res,json)!==true)return;
        await handler(req,res,json,await body(req));
      }catch(e){if(!res.headersSent)json(400,{error:e.message})}
    });
    auth=access(server.origin,launch);
    return {...server,url:auth.issue(),issue:auth.issue};
  };
}
async function studio({model,launch}){
  const drafts=new Map();
  const local=model instanceof LocalModel;
  const services=new Map([['default',model]]);
  if(local){
    services.set('ollama',new LocalModel('http://127.0.0.1:11434/v1'));
    services.set('llama',new LocalModel('http://127.0.0.1:8080/v1'));
  }
  const bundle=require('../../scripts/browser-session.cjs')();
  const components=require('./ui-assets');
  const allowed=new Set(['studio.html','studio.js','studio.css','applets.js','applet-client.js']);
  const server=await authenticated(async(req,res,json,input)=>{
    const frame=assets.origin;
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src "+frame+" 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    if(req.method==='GET'){
      const file=req.url==='/'||req.url.startsWith('/?draft=')?'studio.html':req.url.slice(1);
      if(file==='session.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(bundle);
      if(components.has(req.url)){
        const [asset,mime]=components.get(req.url);
        return res.writeHead(200,{'Content-Type':mime}).end(fs.readFileSync(path.resolve(__dirname,'../../ui',asset)));
      }
      if(!allowed.has(file))return res.writeHead(404).end();
      const type={'.js':'javascript','.html':'html','.css':'css'}[path.extname(file)];
      return res.writeHead(200,{'Content-Type':'text/'+type+'; charset=utf-8'}).end(fs.readFileSync(path.resolve(__dirname,'../../ui',file)));
    }
    const controller=new AbortController();
    res.on('close',()=>controller.abort());
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(150000)]);
    const provider=model.provider||'local';
    if(req.url==='/lint-js')return json(200,{text:require('./js-lint').lint(input.source)});
    if(req.url==='/info'){
      const draft=drafts.get(input.draft);
      drafts.delete(input.draft);
      if(input.draft&&(!draft||draft.until<Date.now()))throw Error('Draft expired. Open the artifact again.');
      return json(200,{frame,provider,endpoint:model.endpoint,model:model.id,local,draft:draft?.project});
    }
    const service=services.get(input.service??'default');
    if(!service)throw Error('Choose a configured model service');
    if(req.url==='/models'){
      const ids=await service.models(signal);
      const picks=provider==='openrouter'?require('./model-picks')(ids):[];
      return json(200,picks.length?{ids,picks}:{ids});
    }
    if(req.url!=='/chat')return json(404,{error:'Unknown route'});
    if(input.provider!==provider||!Array.isArray(input.messages)||!Array.isArray(input.tools)||
       typeof input.id!=='string'||!(await service.models(signal)).includes(input.id))throw Error('Check provider and model selection');
    const client=provider==='openrouter'?service.forModel(input.id):Object.assign(Object.create(service),{id:input.id});
    return json(200,await client.chat(input.messages,input.tools,signal,input.sampling));
  })(launch);
  const assets=await runner(server.origin);
  return {...server,draft(project){
    const key=require('node:crypto').randomUUID();
    for(const [k,d] of drafts)if(d.until<Date.now())drafts.delete(k);
    const url=new URL(server.issue());
    drafts.set(key,{project,until:Date.now()+120000});
    url.searchParams.set('draft',key);
    return url.href;
  },close(){assets.close();server.close()}};
}
// No host tools or library are prepared until an installed target is chosen.
async function browserLibrary(options){
  const mode='workspace',tools=await require('./tools').toolbox({mode});
  const model=options.model.provider==='openrouter'&&options.model.forModel&&options.model.id?options.model.forModel(options.model.id):options.model;
  return require('./web').listen({...options,model,mode,tools,browserStart:true,library:options.library||new (require('./library').Library)()});
}
async function chooser(options){
  let opening=false;
  const servers=new Map();
  const server=await authenticated(async(req,res,json,input)=>{
    if(req.method==='GET'){
      if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(
        fs.readFileSync(path.join(__dirname,'../../ui/choose.html')));
      const asset=require('./ui-assets').get(req.url);
      if(asset)return res.writeHead(200,{'Content-Type':asset[1]}).end(fs.readFileSync(path.join(__dirname,'../../ui',asset[0])));
      if(!['/choose.js','/studio.css'].includes(req.url))return res.writeHead(404).end();
      return res.writeHead(200,{'Content-Type':req.url.endsWith('.js')?'text/javascript':'text/css'}).end(fs.readFileSync(path.join(__dirname,'../../ui',req.url.slice(1))));
    }
    const {mode}=input;
    if(opening||req.url!=='/open'||!['browser','studio','workspace','sandbox'].includes(mode))throw Error('Choose an available target');
    opening=true;
    try{
      if(!servers.has(mode)){
        const model=options.model instanceof LocalModel?new LocalModel(options.model.endpoint,options.model.id):options.model;
        if(mode==='browser')servers.set(mode,await browserLibrary({...options,model}));
        else if(mode==='studio')servers.set(mode,await studio({...options,model}));
        else{
          const tools=await require('./tools').toolbox({mode});
          servers.set(mode,await require('./web').listen({...options,model,mode,tools,library:new (require('./library').Library)()}));
        }
      }
      return json(200,{url:servers.get(mode).issue()});
    }finally{opening=false}
  })(options.launch);
  return {...server,close(){for(const s of servers.values())s.close();server.close()}};
}
module.exports={authenticated,studio,chooser,browserRouter,browserLibrary};
