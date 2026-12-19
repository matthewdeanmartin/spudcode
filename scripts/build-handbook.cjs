'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {gzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'..');
const docs=path.join(root,'docs');
const entries=dir=>fs.readdirSync(dir,{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>path.relative(dir,path.join(f.parentPath,f.name)).replaceAll('\\','/')).sort();

function fingerprint(){
  const inputs=[
    ...fs.readdirSync(docs).sort().filter(f=>f.endsWith('.md')).map(f=>'docs/'+f),
    ...entries(path.join(docs,'.vitepress/theme')).map(f=>'docs/.vitepress/theme/'+f),
    'docs/.vitepress/config.mjs','docs/package-lock.json','ui/help.js','ui/tokens.css',
    'scripts/build-handbook.cjs','scripts/agent-docs.cjs'
  ];
  const hash=createHash('sha256');
  for(const file of inputs)hash.update(file+'\0'+fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n'));
  for(const name of entries(path.join(root,'ui/vendor/uswds')).filter(f=>f.endsWith('.woff2')))
    hash.update(fs.readFileSync(path.join(root,'ui/vendor/uswds',name)));
  hash.update(JSON.stringify(require('./agent-docs.cjs').generate()));
  hash.update(require('../package.json').version);
  hash.update(JSON.stringify(require('../ui/routes').handbook));
  return hash.digest('hex');
}

async function build(){
  process.env.SPUD_HANDBOOK='installed';
  const {build}=await import('../docs/node_modules/vitepress/dist/node/index.js');
  const outDir=path.join(root,'dist/handbook');
  await build(docs,{outDir});
  const files={},media=[];
  for(const name of entries(outDir)){
    if(name.startsWith('media/')){
      if(!/^media\/[\w-]+\.(webm|png|cast)$/.test(name))throw Error('Unexpected media '+name);
      media.push(name);
      continue;
    }
    let bytes=fs.readFileSync(path.join(outDir,name));
    // Keep the app's same-origin script policy. VitePress embeds bootstrap data.
    if(name.endsWith('.html'))bytes=Buffer.from(bytes.toString().replace(/<script([^>]*)>([\s\S]*?)<\/script>/g,(tag,attrs,js)=>{
      if(!js.trim())return tag;
      const file='assets/'+createHash('sha256').update(js).digest('hex')+'.js';
      files[file]=Buffer.from(js).toString('base64');
      return '<script'+attrs+' src="/docs/'+file+'"></script>';
    }));
    files[name]=bytes.toString('base64');
  }
  const {generate,checkoutIndex}=require('./agent-docs.cjs');
  const agents=generate();
  fs.writeFileSync(path.join(root,'llms.txt'),checkoutIndex(agents['llms.txt']));
  const archive=gzipSync(JSON.stringify({source:fingerprint(),files,media,agents}),{level:9});
  fs.writeFileSync(path.join(root,'docs/handbook.json.gz'),archive);
  console.log('Installed handbook:',Object.keys(files).length,'assets,',media.length,'media files,',archive.length,'bytes');
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
module.exports={fingerprint};
