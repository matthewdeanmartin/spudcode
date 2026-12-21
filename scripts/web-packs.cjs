'use strict';
// The lockfile pins the full dependency closure, including browser library internals.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const lock=require('../package-lock.json').packages;
function inventory(root){
  const packs={};
  for(const [id,files] of Object.entries({
    pyodide:['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'],
    typescript:['lib/typescript.js'],'sql.js':['dist/sql-asm.js'],fengari:['src/fengari.js'],
    'pdf-lib':['dist/pdf-lib.min.js'],'pdfjs-dist':['build/pdf.mjs','build/pdf.worker.mjs'],
    '@e965/xlsx':['xlsx.mjs'],fflate:['esm/browser.js']
  })){
    const key='node_modules/'+id,dir=path.join(root,key),{version,license,integrity}=lock[key];
    const meta=JSON.parse(fs.readFileSync(path.join(dir,'package.json')));
    if(meta.version!==version)throw Error('Version mismatch for '+id);
    packs[id]={version,license:license||meta.license,integrity,assets:files.map(name=>{
      const bytes=fs.readFileSync(path.join(dir,name));
      return {name,size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
    })};
  }
  return packs;
}
if(require.main===module){
  const root=path.resolve(__dirname,'..'),dest=path.join(root,'spec/web-packs.json');
  const data=inventory(process.argv[2]&&process.argv[2]!=='--record'?path.resolve(process.argv[2]):root);
  if(process.argv[2]==='--record')fs.writeFileSync(dest,JSON.stringify(data,null,2)+'\n');
  else require('node:assert/strict').deepEqual(data,JSON.parse(fs.readFileSync(dest)));
  console.log(Object.keys(data).length+' browser packs verified. Peak verifier memory '+process.resourceUsage().maxRSS+' KiB.');
}
module.exports={inventory};
