'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {gunzipSync}=require('node:zlib');
const docs=path.resolve(__dirname,'../../docs');
const mime={md:'text/markdown; charset=utf-8',txt:'text/plain; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',json:'application/json',
  woff2:'font/woff2',webm:'video/webm',png:'image/png',cast:'text/plain',svg:'image/svg+xml'};
let archive;
function read(){
  return archive??=JSON.parse(gunzipSync(fs.readFileSync(path.join(docs,'handbook.json.gz'))));
}

function matches(url){
  return /^\/(?:docs\/|(?:llms(?:-full)?\.txt|spudcode-capabilities\.json)(?:\?|$)|(?:operator-skills|skills|\.agents\/skills)\/)/.test(url);
}
function serve(req,res){
  const key=req.url.split('?')[0].slice(1);
  const missing=()=>res.writeHead(404).end('Handbook file unavailable. Restore the complete release.');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
  try{
    const {files,media,agents}=read();
    if(Object.hasOwn(agents,key))return res.writeHead(200,{'Content-Type':mime[path.extname(key).slice(1)]}).end(agents[key]);
    if(!key.startsWith('docs/'))return missing();
    const name=key.slice(5)||'index.html';
    const type=mime[path.extname(name).slice(1)];
    if(Object.hasOwn(files,name))return res.writeHead(200,{'Content-Type':type}).end(Buffer.from(files[name],'base64'));
    // Only paths from the bundled manifest can reach the filesystem.
    if(!media.includes(name))return missing();
    const file=path.join(docs,'public',name);
    const {size}=fs.statSync(file);
    let start=0,end=size-1;
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    if(range){
      start=Number(range[1]);
      if(range[2])end=Math.min(end,Number(range[2]));
      if(start>end)return res.writeHead(416,{'Content-Range':'bytes */'+size}).end();
      res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
    }
    res.writeHead(range?206:200,{'Content-Type':type,'Content-Length':end-start+1,'Accept-Ranges':'bytes'});
    const stream=fs.createReadStream(file,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy()).pipe(res);
  }catch(error){
    if(error.code==='ENOENT')return missing();
    res.writeHead(500).end('Cannot read the handbook. Restore the complete release.');
  }
}
module.exports={read,serve,matches};
