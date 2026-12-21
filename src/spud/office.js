'use strict';
const path=require('node:path'),fs=require('node:fs');
let cache;
function vendor(){
  if(cache)return cache;
  const result=require('esbuild').buildSync({entryPoints:[path.resolve(__dirname,'../../ui/office-workbench.js')],
    bundle:true,write:false,minify:true,format:'iife',platform:'browser',legalComments:'inline',target:'es2022'});
  const notices=['@e965/xlsx','fflate','pdf-lib','pdfjs-dist'].map(id=>fs.readFileSync(path.join(__dirname,'../../node_modules',id,id==='pdf-lib'?'LICENSE.md':'LICENSE'),'utf8'));
  cache={'vendor/spud-office.js':result.outputFiles[0].text+'\n/*'+notices.join('\n').replaceAll('*/','* /')+'*/'};
  return cache;
}
function artifact(){
  return {task:'data',target:'site',files:{
    'index.html':`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src blob: data:; base-uri 'none'; form-action 'none'">
<title>Office tools</title><link rel="stylesheet" href="style.css"><script defer src="vendor/spud-office.js"></script></head>
<body><main><header>OFFICE TOOLS · LOCAL FILES ONLY</header>
<h1>Prepare a new copy</h1>
<label>Task<select id="task"></select></label>
<p id="guide"></p>
<label>Input files<input multiple type="file" id="files"></label>
<label id="options">Options<textarea rows="3" id="settings"></textarea></label>
<p>Use trusted files. Up to 20 files and 8 MiB total. Outputs contain values, with limited formatting. Your originals stay unchanged.</p>
<div><button id="sample">Try an example</button> <button id="run" disabled>Preview changes</button> <button id="save" disabled>Download</button></div>
<p role="alert" id="error"></p><p role="status" id="status"></p>
<pre id="preview"></pre></main></body></html>`,
    'style.css':`body{font:16px/1.45 system-ui;color:#173849;margin:0;background:#f5f8fa}main{max-width:48rem;margin:auto;padding:1.4rem}
header{font-size:.8rem;font-weight:700;letter-spacing:.08em;color:#076a63}h1{margin:.4rem 0 1rem;line-height:1.15}
label{display:block;font-weight:bold;margin:.65rem 0}[hidden]{display:none}input,select,textarea{display:block;box-sizing:border-box;font:inherit;font-weight:400;width:100%;padding:.45rem;background:white;border:1px solid #718899;border-radius:.25rem}
button{border:none;border-radius:.25rem;color:white;background:#075c86;font:inherit;font-weight:bold;padding:.55rem 1rem;margin:.15rem 0;cursor:pointer}button:disabled{background:#526675;opacity:.6;cursor:default}#save{background:#11634c}#error{color:#a22212;font-weight:bold}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:white;padding:.8rem;max-height:20rem;overflow:auto}`,
    'app.js':'// The bundled office workbench runs locally.'
  }};
}
module.exports={vendor,artifact};
