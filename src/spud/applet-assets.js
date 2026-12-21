'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const assets=new Map([
  ['/sql.js','node_modules/sql.js/dist/sql-asm.js'],
  ['/typescript.js','node_modules/typescript/lib/typescript.js'],['/ts-compiler.js','ui/ts-compiler.js'],
  ['/worker.js','ui/applet-worker.js'],['/frame.js','ui/applet-frame.js'],['/render.js','ui/applet-render.js'],
  ['/snippets.js','ui/applet-snippets.js'],
  ['/bash.js','node_modules/just-bash/dist/bundle/browser.js'],
  ...['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'].map(f=>['/'+f,'node_modules/pyodide/'+f])
]);
async function listen(handle){
  const server=http.createServer(handle);
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  return {origin:'http://127.0.0.1:'+server.address().port,close(){server.close();server.closeAllConnections()}};
}
async function runner(parent){
  let bash,typeLibs,lua,documents;
  const sites=new Map();
  const server=await listen((req,res)=>{
    if(req.headers.host!==new URL(server.origin).host||req.method!=='GET')return res.writeHead(403).end();
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'; worker-src "+(req.url==='/'?"'self'":"'none'")+"; frame-ancestors "+parent);
    res.setHeader('X-Content-Type-Options','nosniff');
    if(req.url.startsWith('/site/')){
      const item=sites.get(req.url);
      if(!item||item.until<Date.now())return res.writeHead(404).end();
      sites.delete(req.url);
      res.setHeader('Content-Security-Policy',"sandbox allow-scripts"+(item.downloads?" allow-downloads":"")+"; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors "+parent);
      return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}).end(item.html);
    }
    if(req.url==='/transform.js'){
      res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-eval'; worker-src 'none'; connect-src 'none'");
      res.setHeader('Content-Type','text/javascript');
      return res.end(fs.readFileSync(require.resolve('papaparse'),'utf8')+'\n;'+['modular','transform-worker'].map(name=>fs.readFileSync(path.resolve(__dirname,'../../ui/'+name+'.js'),'utf8')).join('\n'));
    }
    if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><body><script src="/render.js"></script><script src="/frame.js"></script>');
    if(req.url==='/documents.js'){
      try{
        documents??=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../../ui/document-runtime.js')],
          bundle:true,write:false,platform:'browser',globalName:'SpudDocuments',format:'iife',minify:true}).outputFiles[0].contents;
        return res.writeHead(200,{'Content-Type':'text/javascript'}).end(documents);
      }catch{return res.writeHead(500).end()}
    }
    if(req.url==='/lua.js'){
      try{
        lua??=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../../ui/lua-runtime.js')],
          bundle:true,write:false,platform:'browser',define:{process:'undefined','process.env.FENGARICONF':'undefined'},globalName:'SpudLua',format:'iife',minify:true}).outputFiles[0].contents;
        return res.writeHead(200,{'Content-Type':'text/javascript'}).end(lua);
      }catch{return res.writeHead(500).end()}
    }
    if(req.url==='/type-libs.js'){
      if(!typeLibs){
        const dir=path.dirname(require.resolve('typescript'));
        const names=fs.readdirSync(dir).filter(name=>/^lib\.[a-z0-9.]+\.d\.ts$/.test(name));
        typeLibs='self.typeLibs='+JSON.stringify(Object.fromEntries(names.map(n=>[n,fs.readFileSync(path.join(dir,n),'utf8')])));
      }
      return res.writeHead(200,{'Content-Type':'text/javascript'}).end(typeLibs);
    }
    const asset=assets.get(req.url);
    if(!asset)return res.writeHead(404).end();
    const type={'.wasm':'application/wasm','.js':'text/javascript','.zip':'application/zip','.json':'application/json'}[path.extname(asset)];
    res.setHeader('Content-Type',type);
    if(req.url==='/bash.js'){
      // The published browser entry still imports npm packages by bare name.
      try{
        bash??=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../..',asset)],
          bundle:true,write:false,alias:{'node:zlib':path.resolve(__dirname,'../../ui/no-zlib.js')},
          format:'iife',globalName:'SpudShell',minify:true}).outputFiles[0].contents;
        return res.end(bash);
      }catch{return res.writeHead(500).end()}
    }
    fs.createReadStream(path.resolve(__dirname,'../..',asset)).on('error',()=>res.writeHead(500).end()).pipe(res);
  });
  server.publish=(html,downloads=false)=>{
    const key='/site/'+require('node:crypto').randomUUID();
    for(const [id,item] of sites)if(item.until<Date.now())sites.delete(id);
    if(sites.size>=32)throw Error('Too many pending previews');
    sites.set(key,{html,downloads,until:Date.now()+60000});
    return server.origin+key;
  };
  return server;
}
module.exports={listen,runner};
