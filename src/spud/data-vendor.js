'use strict';
// This entry point and the library list belong to the installation. Generated
// project paths never reach the bundler or the host file system.
const fs=require('node:fs'),path=require('node:path');
const asset='vendor/spud-data.js';
let cache;
function vendor(){
  if(cache)return cache;
  const root=path.resolve(__dirname,'../..');
  const result=require('esbuild').buildSync({entryPoints:[path.join(root,'ui/data-runtime.js')],
    absWorkingDir:root,alias:{'simple-statistics':require.resolve('simple-statistics')},platform:'browser',format:'iife',bundle:true,write:false,metafile:true,minify:true,target:'es2022',
    legalComments:'inline',external:['fs','path','crypto','node:fs','node:crypto','node:path']});
  const packages=new Set();
  for(const file of Object.keys(result.metafile.inputs)){
    const match=file.replaceAll('\\','/').match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
    if(match)packages.add(path.resolve(root,match[1]));
  }
  const notices=[...packages].sort().map(dir=>{
    const {name,version}=JSON.parse(fs.readFileSync(path.join(dir,'package.json')));
    const names=fs.readdirSync(dir).filter(n=>/^(license|notice)(\.md|\.txt)?$/i.test(n));
    if(!names.length)throw Error('No license found for '+name);
    return name+' '+version+'\n'+names.map(n=>fs.readFileSync(path.join(dir,n),'utf8')).join('\n');
  }).join('\n\n');
  cache={ [asset]:result.outputFiles[0].text+'\n/*\n'+notices.replaceAll('*/','* /')+'\n*/\n' };
  return cache;
}
function resources(files){
  if(files['index.html']?.includes('vendor/spud-office.js'))return {...files,...require('./office').vendor()};
  return /<script\b[^>]*\bsrc\s*=\s*["']?(?:\.\/)?vendor\/spud-data\.js\b/i.test(files['index.html']||'')?
    {...files,...vendor()}:files;
}
module.exports={resources,vendor,asset};
