'use strict';
// Reads one wide worksheet a row at a time. Runs offline. Nothing is saved until Download.
const {XLSX,Papa,downloadCSV}=window.SpudData;
const el=id=>document.getElementById(id);
const DECISION='My decision',NOTES='My notes';
let columns=[],rows=[],shown=[],current=null,book=null;

function decode(bytes){
  // Excel's plain CSV option on Windows still writes windows-1252.
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch{return new TextDecoder('windows-1252').decode(bytes)}
}
function table(grid){
  if(grid.length<2)throw Error('Include a header row and at least one data row.');
  const width=grid.reduce((n,r)=>Math.max(n,r.length),0),seen=new Map();
  columns=Array.from({length:width},(_,i)=>{
    const base=String(grid[0][i]??'').replace(/\s+/g,' ').trim()||'Column '+(i+1);
    const n=(seen.get(base)||0)+1;
    seen.set(base,n);
    return n>1?base+' ('+n+')':base;
  });
  rows=grid.slice(1).filter(r=>r.some(v=>String(v??'').trim())).map((r,i)=>{
    // Undo the apostrophe our own CSV export adds before formula-like text.
    const cells=columns.map((_,j)=>String(r[j]??'').replace(/^'(?=\s*[=+@-])/,''));
    const pick=name=>columns.includes(name)?cells[columns.indexOf(name)]:'';
    return {number:i+1,cells,decision:pick(DECISION),notes:pick(NOTES),all:cells.join('\n').toLowerCase(),score:0,words:[]};
  });
  if(!rows.length)throw Error('No data rows found.');
}
function choose(id,first,guess){
  const select=el(id);
  select.replaceChildren(...(first?[new Option(first,'')]:[]),...columns.map((name,i)=>new Option(name,String(i))));
  select.value=guess>=0?String(guess):first?'':'0';
}
function setup(){
  const find=re=>columns.findIndex(name=>re.test(name));
  const size=columns.map((_,i)=>rows.slice(0,200).reduce((n,r)=>n+r.cells[i].length,0));
  choose('title','',find(/title|^name$|subject/i));
  choose('place','None',find(/location|city|site|office/i));
  choose('long','',size.indexOf(Math.max(...size)));
  el('search').value='';
  el('decision').value='';
  places();
  el('workspace').hidden=false;
  rank();
}
function places(){
  const i=el('place').value,names=i===''?[]:[...new Set(rows.map(r=>r.cells[i].trim()))].sort();
  el('where').replaceChildren(new Option('Everywhere',''),...names.map(n=>new Option(n||'(blank)','='+n)));
  el('where').parentElement.hidden=!names.length;
}
function rank(){
  const about=el('about').value.trim(),title=el('title').value,long=el('long').value;
  const ranks=about?RowText.rank(rows.map(r=>r.cells[title]+'\n'+r.cells[long]),about):[];
  rows.forEach((r,i)=>Object.assign(r,ranks[i]||{score:0,words:[]}));
  list();
}
function list(){
  const terms=el('search').value.toLowerCase().split(/\s+/).filter(Boolean),place=el('place').value,where=el('where').value,decision=el('decision').value;
  shown=rows.filter(r=>terms.every(t=>r.all.includes(t))&&(!where||r.cells[place].trim()===where.slice(1))&&
    (!decision||(decision==='none'?!r.decision:r.decision===decision)));
  if(el('about').value.trim())shown.sort((a,b)=>b.score-a.score||a.number-b.number);
  el('status').textContent=shown.length+' of '+rows.length+' rows';
  el('rows').replaceChildren(...shown.map(r=>{
    const item=document.createElement('button'),name=document.createElement('strong'),meta=document.createElement('span');
    item.type='button';
    name.textContent=r.cells[el('title').value].trim()||'(untitled)';
    meta.textContent=[place===''?'':r.cells[place].trim(),r.decision].filter(Boolean).join(' · ');
    item.append(name,meta);
    item.onclick=()=>show(r);
    r.item=item;
    return item;
  }));
  if(!shown.includes(current))current=shown[0]||null;
  show(current);
}
function show(row){
  current?.item?.removeAttribute('aria-current');
  current=row;
  el('detail').hidden=!row;
  if(!row)return;
  row.item.setAttribute('aria-current','true');
  row.item.scrollIntoView({block:'nearest'});
  const at=shown.indexOf(row),long=Number(el('long').value),title=Number(el('title').value);
  el('position').textContent=(at+1)+' of '+shown.length+' · spreadsheet record '+row.number;
  el('previous').disabled=at<1;
  el('next').disabled=at===shown.length-1;
  el('heading').textContent=row.cells[title].trim()||'(untitled)';
  el('matches').textContent=row.words.length?'Words in common — '+row.words.join(', '):'';
  el('facts').replaceChildren(...columns.flatMap((name,i)=>{
    if([long,title].includes(i)||[DECISION,NOTES].includes(name)||!row.cells[i].trim())return [];
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=name;dd.textContent=row.cells[i].trim();
    return [dt,dd];
  }));
  const body=[];
  for(const {type,text} of RowText.blocks(row.cells[long])){
    const node=document.createElement({heading:'h3',item:'li',text:'p'}[type]);
    node.textContent=text;
    if(type!=='item'){body.push(node);continue}
    if(body.at(-1)?.tagName!=='UL')body.push(document.createElement('ul'));
    body.at(-1).append(node);
  }
  el('body').replaceChildren(...body);
  el('body').scrollTop=0;
  el('mark').value=row.decision;
  el('notes').value=row.notes;
}
async function open(file,sheet=0){
  try{
    el('error').textContent='';
    if(file){
      el('status').textContent='Reading…';
      if(file.size>50*1024*1024)throw Error('Choose a file up to 50 MB.');
      const bytes=new Uint8Array(await file.arrayBuffer());
      book=null;
      if(/\.xls[xm]$/i.test(file.name))book=XLSX.read(bytes,{type:'array',cellFormula:false,cellHTML:false});
      else if(/\.(csv|tsv|txt)$/i.test(file.name)){
        const parsed=Papa.parse(decode(bytes).replace(/^\ufeff/,''),{skipEmptyLines:'greedy'});
        const bad=parsed.errors.find(e=>e.type==='Quotes');
        if(bad)throw Error('Check the quotation marks near record '+((bad.row??0)+1)+'. Saving as XLSX usually avoids this.');
        table(parsed.data);
      }else throw Error('Use an XLSX, CSV or TSV file. In Excel choose Save As for older formats.');
      el('worksheet').replaceChildren(...(book?.SheetNames||[]).map((n,i)=>new Option(n,String(i))));
      el('worksheet').parentElement.hidden=!(book?.SheetNames.length>1);
    }
    if(book)table(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[sheet]],{header:1,raw:false,defval:'',blankrows:false}));
    current=null;
    setup();
  }catch(e){
    rows=[];current=null;
    el('workspace').hidden=true;
    el('status').textContent='';
    el('error').textContent=e.message;
  }
}
el('file').onchange=e=>{if(e.target.files[0])open(e.target.files[0])};
el('worksheet').onchange=e=>open(null,Number(e.target.value));
for(const id of ['title','long'])el(id).onchange=rank;
el('place').onchange=()=>{places();list()};
for(const id of ['where','decision'])el(id).onchange=list;
el('search').oninput=list;
// A new ranking starts at its best row.
el('match').onclick=()=>{current=null;rank()};
el('previous').onclick=()=>show(shown[shown.indexOf(current)-1]);
el('next').onclick=()=>show(shown[shown.indexOf(current)+1]);
el('notes').oninput=e=>{current.notes=e.target.value};
el('mark').onchange=e=>{
  current.decision=e.target.value;
  const place=el('place').value;
  current.item.lastChild.textContent=[place===''?'':current.cells[place].trim(),current.decision].filter(Boolean).join(' · ');
};
el('save').onclick=()=>{
  try{
    const keep=columns.map((name,i)=>[name,i]).filter(([name])=>![DECISION,NOTES].includes(name));
    downloadCSV('reviewed-rows.csv',rows.map(r=>Object.fromEntries([[DECISION,r.decision],[NOTES,r.notes],...keep.map(([name,i])=>[name,r.cells[i]])])));
  }catch(e){el('error').textContent=e.message}
};
