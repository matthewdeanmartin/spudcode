'use strict';
const fs=require('node:fs'),path=require('node:path');
const {zipSync,strToU8}=require('fflate');
const {createHash}=require('node:crypto');
// Only installed Pyodide assets and the chosen function are included. No host launcher.
module.exports=function pythonExport(app){
  const root=path.resolve(__dirname,'../../node_modules/pyodide');
  const assets=['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'];
  const contents=Object.fromEntries(assets.map(file=>[file,fs.readFileSync(path.join(root,file))]));
  const {version,license}=JSON.parse(fs.readFileSync(path.join(root,'package.json')));
  const hashes=Object.fromEntries(assets.map(file=>[file,createHash('sha256').update(contents[file]).digest('hex')]));
  contents['runtime.json']=strToU8(JSON.stringify({name:'pyodide',version,license,source:'https://github.com/pyodide/pyodide/tree/'+version,sha256:hashes},null,2));
  const spec=require('../../ui/applets').create(app.task,'python',app.files,app.spec);
  contents['input.json']=strToU8(JSON.stringify(spec.examples[0][0],null,2));
  contents['function.json']=strToU8(JSON.stringify(app.files['app.py']));
  contents['index.html']=strToU8(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Browser Python</title><style>main{max-width:48rem;margin:auto;font:1rem/1.5 system-ui}textarea,pre{width:100%;white-space:pre-wrap;overflow-wrap:anywhere}button{padding:.6rem}</style>
<main><h1>Browser Python</h1><p>Run a Python function locally in your browser.</p>
<label>Input JSON<textarea id="input" rows="8"></textarea></label>
<label>Load JSON file <input type="file" id="file" accept=".json"></label>
<button id="run" disabled>Run</button> <button id="stop" disabled>Stop</button>
<pre role="status" id="output"></pre></main><script src="client.js"></script></html>`);
  contents['client.js']=fs.readFileSync(path.resolve(__dirname,'../../ui/python-client.js'));
  const worker=fs.readFileSync(path.resolve(__dirname,'../../ui/applet-worker.js'),'utf8');
  contents['worker.js']=strToU8(worker.replace("importScripts('/pyodide.js')","importScripts('./pyodide.js')").replace("location.origin+'/'","new URL('.',location.href).href"));
  return Buffer.from(zipSync(contents,{level:0})).toString('base64');
};
