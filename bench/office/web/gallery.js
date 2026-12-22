'use strict';
const fs=require('node:fs'),path=require('node:path');
const catalog=require('./catalog');
const entries=[
  ['expense-cleaner','Expense report cleaner','Remove duplicates, flag invalid expenses and choose whether to include refunds.'],
  ['expense-split','Bill splitter','Divide a bill evenly and distribute leftover cents.'],
  ['sales-dashboard','Regional sales dashboard','Filter sales by region and explore trends and product totals.'],
  ['spending-pivot','Quarterly spending','Compare first-quarter spending across departments and switch years.'],
  ['meeting-length','Meeting duration','Calculate minutes between two times, even across midnight.'],
  ['sales-regression','Sales forecast','Estimate sales from advertising, staffing and discounts using multiple regression.'],
  ['travel-claim','Mileage reimbursement','Calculate a travel claim in cents from miles and a rate per mile.'],
  ['invoice-editor','Invoice tracker','Add, update and remove invoices. See invoice count and total cents.']
];
const items=entries.map(([key,title,description])=>{
  const id='office-'+key,task=catalog.find(id);
  const {sample}=task;
  const example=task.journey?.[0];
  return {id,title,description,thumbnail:'/gallery/'+key+'.png',sample,example,task:sample?'data':'website',
    total:sample?require('./data-grade').names.length:3+task.journey.slice(0,6).length,
    tokens:require('../../../src/spud/token-budget').standard,rubric:sample?'office-data-v1':'office-dom-v4'};
});
function lookup(id){
  const item=items.find(x=>x.id===id);
  if(!item)throw Error('Unknown gallery app.');
  return item;
}
// Only reviewed source ships with the gallery. Spreadsheet scripts originated
// in the Qwen4 35B data tiers run. Never ship recordings or private workbooks.
function reference(id){
  const item=lookup(id),task=catalog.find(id);
  const script=fs.readFileSync(path.join(__dirname,'examples',task.id+'.js'),'utf8');
  const files=require('../../../ui/applets').create(item.task,'site').project.snapshot();
  if(task.data)files['app.js']=script;
  else{
    const labels={id:'Invoice ID',cents:'Amount in cents',rate:'Cents per mile'};
    const fields=Object.entries(task.controls).map(([key,type])=>{
      const label=labels[key]||key[0].toUpperCase()+key.slice(1);
      return type==='button'?'<button id="'+key+'">'+label+'</button>':
        '<label for="'+key+'">'+label+'</label><input id="'+key+'" type="'+type+'">';
    });
    files['index.html']=files['index.html'].replace('<head>','<head><title>'+item.title+'</title>')
      .replace('</main>',['<h1>'+item.title+'</h1>',...fields,'<output id="result"></output></main>'].join('\n'));
    files['style.css']=`body {font: 1rem/1.5 system-ui; color: #173853; margin: 0; background: #f3f7fa}
main {display: grid; gap: .75rem; max-width: 28rem; margin: auto; padding: 1.5rem}
h1 {font-size: 1.6rem}
input, button, output {font: inherit; min-width: 0; padding: .75rem; border-radius: .3rem}
input {border: 1px solid #627689}
button {cursor: pointer; background: #145e59; color: white; border: none}
output {background: #d9eeea; overflow-wrap: anywhere; font-size: 1.3rem}`;
    files['app.js']="const get = id => document.getElementById(id);\nconst show = value => get('result').textContent = value;\n"+script;
  }
  return {files,task:item.task,target:'site'};
}
// Office batch runners end each recording filename with the task ID.
// Workspace runs use UUIDs and are read separately from the summary index.
const suffixes=entries.map(([key])=>key+'.json');
function recording(name,dir){
  return dir.startsWith('spud-applets-')&&suffixes.some(suffix=>name.endsWith(suffix));
}
module.exports={items,lookup,reference,recording};
