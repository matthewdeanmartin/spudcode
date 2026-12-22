'use strict';
const fs=require('node:fs');
// Shipped as an ordinary data applet, so preview and standalone HTML export work unchanged.
module.exports=function reader(){
  const source=name=>fs.readFileSync(require.resolve('../../ui/'+name),'utf8');
  return {task:'data',target:'site',files:{
    'index.html':`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src blob: data:; base-uri 'none'; form-action 'none'">
<title>Row reader</title><link rel="stylesheet" href="style.css">
<script defer src="vendor/spud-data.js"></script><script defer src="app.js"></script></head>
<body><main>
<h1>Read a spreadsheet one row at a time</h1>
<p>For sheets with too many columns and pages of text in one cell. Your file stays in this page. Nothing is uploaded.</p>
<div class="bar"><label>XLSX or CSV file<input id="file" type="file" accept=".xlsx,.xlsm,.csv,.tsv,.txt"></label>
<label hidden>Worksheet<select id="worksheet"></select></label></div>
<p id="error" role="alert"></p><p id="status" role="status"></p>
<div id="workspace" hidden>
<div class="bar">
<label>Title column<select id="title"></select></label>
<label>Location column<select id="place"></select></label>
<label>Long text column<select id="long"></select></label>
</div>
<div class="bar">
<label>Contains all these words<input id="search" type="search"></label>
<label>Location<select id="where"></select></label>
<label>Decision<select id="decision"><option value="">All rows</option><option value="none">Undecided</option><option>Yes</option><option>Maybe</option><option>No</option></select></label>
</div>
<div class="bar"><label class="wide">Paste a resume or a list of skills to sort by words in common<textarea id="about" rows="3"></textarea></label>
<button id="match">Sort by match</button></div>
<p class="hint">This counts shared words. It cannot judge seniority, clearance or whether you would like the job.</p>
<div class="split"><nav id="rows" aria-label="Rows"></nav>
<article id="detail">
<div class="bar"><button id="previous">Previous</button><button id="next">Next</button><span id="position"></span></div>
<h2 id="heading"></h2><p id="matches"></p>
<div class="bar"><label>My decision<select id="mark"><option value="">Undecided</option><option>Yes</option><option>Maybe</option><option>No</option></select></label>
<label class="wide">My notes<input id="notes"></label></div>
<div id="body" tabindex="0" role="region" aria-label="Long text"></div>
<dl id="facts"></dl>
</article></div>
<div class="bar"><button id="save">Download with my decisions</button><span>Decisions live in this page until you download. Open the downloaded CSV here to continue.</span></div>
</div></main></body></html>`,
    'style.css':`*{box-sizing:border-box}[hidden]{display:none!important}
body{font:16px/1.5 system-ui;color:#1b2b34;background:#fff;margin:0}main{max-width:80rem;margin:auto;padding:1rem}
h1{font-size:1.5rem;margin:0 0 .3rem}h2{margin:.4rem 0;line-height:1.2}h3{margin:1.1rem 0 .3rem;font-size:1.05rem}
.bar{display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:end;margin:.6rem 0}label{display:grid;gap:.2rem;font-weight:600;flex:1 1 12rem;min-width:0}.wide{flex:3 1 20rem}
input,select,textarea{font:inherit;font-weight:400;width:100%;padding:.4rem;color:inherit;background:#fff;border:1px solid #5c6f7b;border-radius:.2rem}
button{font:inherit;font-weight:600;color:#fff;background:#005ea2;border:0;border-radius:.25rem;padding:.5rem .9rem;cursor:pointer}button:disabled{background:#5c6f7b;cursor:default}
:focus-visible{outline:3px solid #2491ff;outline-offset:2px}#error{color:#a01c1c;font-weight:600}#error:empty,#matches:empty{display:none}.hint,#position{color:#44545e}
.split{display:grid;grid-template-columns:minmax(14rem,22rem) minmax(0,1fr);gap:1rem;border-block:1px solid #a9b8c6;padding-block:.8rem}
#rows{max-height:44rem;overflow:auto}#rows button{display:block;width:100%;text-align:left;color:inherit;background:none;border-radius:0;border-bottom:1px solid #dfe5e9;font-weight:400}
#rows span{display:block;color:#44545e;font-size:.9rem}#rows button[aria-current]{background:#d9e8f6}
#body{max-width:46rem;max-height:34rem;overflow:auto;border-top:1px solid #dfe5e9;overflow-wrap:anywhere}#body p{margin:.5rem 0}#body li{margin:.25rem 0}
#facts{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.2rem 1rem;border-top:1px solid #dfe5e9;padding-top:.8rem}dt{font-weight:600;max-width:14rem}dd{margin:0;white-space:pre-line;overflow-wrap:anywhere}
@media(max-width:700px){.split{grid-template-columns:1fr}#rows{max-height:14rem}#facts{grid-template-columns:1fr}}`,
    'app.js':source('reader-rank.js')+'\n'+source('reader-app.js').replace("'use strict';\n",'')
  }};
};
