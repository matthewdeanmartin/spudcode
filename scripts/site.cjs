'use strict';
// Assemble only the public demo and VitePress output. Refuse to overwrite unrelated files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const site=path.resolve(__dirname,'../dist/site');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function files(dir){
  const rows=[];
  for(const f of fs.readdirSync(dir,{withFileTypes:true})){
    const target=path.join(dir,f.name);
    if(f.isDirectory())rows.push(...files(target));
    else if(f.isFile()&&fs.lstatSync(target).nlink===1)rows.push(target);
    else throw Error('Unexpected link or special file '+target);
  }
  return rows;
}
function manifest(){
  return files(site).filter(f=>f!==path.join(site,'SHA256SUMS')).sort().map(f=>
    hash(fs.readFileSync(f))+'  '+path.relative(site,f).split(path.sep).join('/')
  ).join('\n')+'\n';
}
function build(){
  const demo=path.resolve(__dirname,'../dist/pages');
  const guide=path.resolve(__dirname,'../docs/.vitepress/dist');
  require('./pages.cjs').build(demo);
  files(guide);
  if(fs.existsSync(site)){
    if(!fs.lstatSync(site).isDirectory())throw Error('Invalid site output');
    const ordered=text=>text.trimEnd().split('\n').sort().join('\n');
    const previous=ordered(manifest());
    // Only replace a previous generated site.
    if(previous!==ordered(fs.readFileSync(path.join(site,'SHA256SUMS'),'utf8')))throw Error('Unrecognized site output');
    fs.rmSync(site,{recursive:true});
  }
  fs.cpSync(demo,site,{recursive:true});
  fs.cpSync(guide,path.join(site,'docs'),{recursive:true});
  for(const [name,text] of Object.entries(require('./agent-docs.cjs').generate(true))){
    const file=path.join(site,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,text,{flag:'wx'});
  }
  const sums=path.join(site,'SHA256SUMS');
  fs.writeFileSync(sums,manifest());
  console.log('Built',files(site).length-1,'public files');
}
function preview(port=4191){
  const assets=new Map();
  for(const file of files(site)){
    const name=path.relative(site,file).split(path.sep).join('/');
    assets.set('/spudcode/'+name,fs.readFileSync(file));
  }
  const mime={'.md':'text/markdown; charset=utf-8','.txt':'text/plain; charset=utf-8','.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2',
    '.webm':'video/webm','.gif':'image/gif','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'};
  return require('node:http').createServer((req,res)=>{
    let key=req.url.split('?')[0];
    if(key.endsWith('/'))key+='index.html';
    if(!assets.has(key))return res.writeHead(404).end();
    res.setHeader('Content-Type',mime[path.extname(key)]||'text/plain');
    res.end(assets.get(key));
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/spudcode/'));
}
if(require.main===module)process.argv.includes('--serve')?preview():build();
module.exports={preview,build};
