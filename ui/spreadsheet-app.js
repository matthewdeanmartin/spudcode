'use strict';
const byId=id=>document.getElementById(id);
const controls=byId('controls');
const compare=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
let columns=[];
function options(id,first,names){
  const select=byId(id),prior=select.value;
  select.replaceChildren(new Option(first,''),...names.map(key=>new Option(key,key)));
  if(names.includes(prior))select.value=prior;
}
function reset(){
  for(const field of controls.querySelectorAll('select'))field.selectedIndex=0;
  byId('search').value='';
}
function load(rows){
  columns=Object.keys(rows[0]);
  options('column','All columns',columns);
  options('group','No grouping',columns);
  options('sum','Count only',columns);
  reset();
  controls.hidden=false;
}
function numeric(value){
  const text=value.trim();
  if(!text)return 0;
  if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text))throw Error('Cannot sum “'+text.slice(0,60)+'”. Choose a numeric column or filter these rows out.');
  const number=Number(text.replaceAll(',',''));
  if(!Number.isFinite(number))throw Error('Number out of range.');
  return number;
}
function calculate(rows){
  const query=byId('search').value.trim().toLowerCase(),col=byId('column').value;
  const group=byId('group').value,sum=byId('sum').value;
  const fields=col?[col]:columns;
  if(query)rows=rows.filter(row=>fields.some(key=>row[key].toLowerCase().includes(query)));
  const matched=rows.length;
  if(group||sum){
    const groups=new Map();
    for(const row of rows){
      const key=group?row[group]:'All rows';
      if(!groups.has(key))groups.set(key,{Group:key,Rows:0});
      const item=groups.get(key);
      item.Rows++;
      if(sum)item.Total=(item.Total??0)+numeric(row[sum]);
    }
    rows=Array.from(groups.values());
    if(sum)for(const item of rows)item.Total=Number(item.Total.toPrecision(15));
  }
  options('sort','Original order',rows.length?Object.keys(rows[0]):[]);
  const sort=byId('sort').value,dir=byId('direction').selectedIndex?-1:1;
  if(sort){
    let numbers;
    try{numbers=new Map(rows.map(r=>[r,numeric(String(r[sort]))]))}catch{numbers=null}
    rows.sort((a,b)=>dir*(numbers?numbers.get(a)-numbers.get(b):compare.compare(a[sort],b[sort])));
  }
  byId('summary').textContent=matched+' matching rows'+(sum?' · Sum of '+sum:'');
  return rows;
}
const refresh=window.SpudData.start(calculate,load);
controls.onchange=refresh;
byId('search').oninput=refresh;
byId('reset').onclick=()=>{reset();refresh()};
