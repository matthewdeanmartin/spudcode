'use strict';
// Shipped as ordinary data-applet source. No API credentials or user rows in exports.
module.exports=function spreadsheet(){
  const files=require('../../ui/applets').create('data','site').project.snapshot();
  files['index.html']=files['index.html'].replace('First sheet','Choose a worksheet')
    .replace('<p id="status"',`<label hidden>Worksheet <select id="worksheet"></select></label>
<small>Results use displayed cell values. Formulas and formatting stay in the original. Numeric totals use a decimal point.</small>
<p id="status"`)
    .replace('<div id="controls"></div>',`<div id="controls" hidden>
<label>Find in<select id="column"></select></label>
<label>Contains<input id="search" type="search"></label>
<label>Group by<select id="group"></select></label>
<label>Sum column<select id="sum"></select></label>
<label>Sort by<select id="sort"></select></label>
<label>Direction<select id="direction"><option>Ascending</option><option>Descending</option></select></label>
<button id="reset">Reset</button>
</div>`);
  files['style.css']+='[hidden]{display:none!important} #controls{align-items:end} #controls label{display:grid;gap:.3rem;font-weight:600;flex:1 1 11rem;min-width:0} select,input[type=search]{background:white;color:inherit;border:1px solid #567;padding:.5rem;border-radius:.25rem} #controls button{margin-bottom:.1rem}';
  files['app.js']=require('node:fs').readFileSync(require.resolve('../../ui/spreadsheet-app.js'),'utf8');
  return {task:'data',target:'site',files};
};
