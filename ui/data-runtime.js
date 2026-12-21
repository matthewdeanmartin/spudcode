// Bundled locally by src/spud/data-vendor.js. Runs inside the applet only.
'use strict';
const Papa=require('papaparse'),XLSX=require('@e965/xlsx');
const Chart=require('chart.js/auto'),Regression=require('ml-regression-multivariate-linear');
const stats=require('simple-statistics'),sqlite=require('sql.js/dist/sql-asm.js');
const {unzipSync}=require('fflate');
const get=id=>document.getElementById(id);
function limit(rows){
  if(rows.length>10001||rows.some(r=>r.length>100)||rows.reduce((n,r)=>n+r.length,0)>200000)
    throw Error('Use up to 10,000 rows, 100 columns and 200,000 cells.');
}
async function read(file,sheetIndex=0,onSheets){
  if(!file||!file.size||file.size>4*1024*1024)throw Error('Choose a nonempty CSV or XLSX file up to 4 MB.');
  let grid;
  if(/\.csv$/i.test(file.name)){
    grid=[];
    const parsed=Papa.parse(await file.text(),{delimiter:',',skipEmptyLines:'greedy',step(row,parser){
      if(row.errors.length)throw Error('Check CSV quoting near row '+(grid.length+1));
      grid.push(row.data);
      if(grid.length>10001||row.data.length>100)parser.abort();
    }});
    if(parsed.meta.aborted)throw Error('CSV exceeds row or column limit.');
  }else if(/\.xlsx$/i.test(file.name)){
    const bytes=new Uint8Array(await file.arrayBuffer());
    let size=0,count=0;
    unzipSync(bytes,{filter(entry){
      size+=entry.originalSize;
      if(++count>512||size>16*1024*1024)throw Error('Workbook too large when expanded.');
      return false;
    }});
    const wb=XLSX.read(bytes,{type:'array',sheets:sheetIndex,cellFormula:false,cellHTML:false,sheetRows:10002});
    onSheets?.(wb.SheetNames);
    const sheet=wb.Sheets[wb.SheetNames[sheetIndex]];
    if(!sheet?.['!ref'])throw Error('The selected worksheet is empty.');
    const {s,e}=XLSX.utils.decode_range(sheet['!fullref']||sheet['!ref']);
    if(e.r-s.r>10000||e.c-s.c>=100||(1+e.c-s.c)*(1+e.r-s.r)>200000)throw Error('Worksheet exceeds the size limit.');
    grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:'',blankrows:false});
  }else throw Error('Use a .csv or .xlsx file.');
  limit(grid);
  if(grid.length<2)throw Error('Include a header row and at least one data row.');
  const headers=grid.shift().map(x=>String(x).trim());
  if(headers.some(h=>!h||['__proto__','constructor','prototype'].includes(h))||new Set(headers).size!==headers.length)
    throw Error('Choose unique, nonempty column names.');
  return grid.map((row,i)=>{
    if(row.length!==headers.length)throw Error('Row '+(i+2)+' has '+row.length+' cells. Expected '+headers.length+'.');
    return Object.fromEntries(headers.map((name,j)=>[name,String(row[j]??'')]));
  });
}
function matrix(rows){
  const shape=value=>value===null?'null':Array.isArray(value)?'an array':typeof value;
  if(!Array.isArray(rows))throw Error('Expected an array of row objects. Got '+shape(rows)+'. Return rows from calculate. SpudCode renders the table.');
  const bad=rows.findIndex(r=>!r||typeof r!=='object'||Array.isArray(r));
  if(bad!==-1)throw Error('Output row '+(bad+1)+' is '+shape(rows[bad])+'. Use an object with column names as keys.');
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
  if(keys.length>100||rows.length>10000||rows.length*keys.length>200000)throw Error('Too many output cells.');
  return [keys,...rows.map((r,i)=>keys.map(k=>{
    const v=Object.hasOwn(r,k)?r[k]:'';
    if(v!=null&&!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))
      throw Error('Check output row '+(i+1)+', column '+k+'. Use text, a finite number or a boolean.');
    return v??'';
  }))];
}
function table(target,rows){
  const root=typeof target==='string'?document.querySelector(target):target;
  const [keys,...data]=matrix(rows);
  const t=document.createElement('table');
  const add=(row,values,tag)=>values.forEach(x=>{
    const cell=document.createElement(tag);
    cell.textContent=String(x);
    row.append(cell);
  });
  add(t.createTHead().insertRow(),keys,'th');
  const body=t.createTBody();
  for(const values of data.slice(0,100))add(body.insertRow(),values,'td');
  root.replaceChildren(t);
}
function download(name,content,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function downloadCSV(name,rows){
  const data=matrix(rows).map(row=>row.map(x=>typeof x==='string'&&/^(?:[\t\r\n]|\s*[=+@-])/.test(x)?"'"+x:x));
  download(name,'\ufeff'+Papa.unparse(data),'text/csv;charset=utf-8');
}
function downloadExcel(name,rows){
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(matrix(rows)),'Results');
  download(name,XLSX.write(wb,{type:'array',bookType:'xlsx'}),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function start(transform,onLoad){
  if(typeof transform!=='function'||onLoad!=null&&typeof onLoad!=='function')throw Error('Use D.start(calculate, onLoad). Both arguments are functions.');
  let source=[],result=[],revision=0;
  const status=get('status'),file=get('file'),drop=get('drop');
  function clear(){
    result=[];
    get('csv').disabled=get('excel').disabled=true;
    for(const id of ['result','issues','summary'])get(id).replaceChildren();
  }
  async function refresh(){
    if(!source.length)return;
    const id=++revision;
    clear();
    try{
      const rows=await transform(structuredClone(source));
      if(id!==revision)return;
      table('#result',rows);
      result=rows;
      get('csv').disabled=get('excel').disabled=!rows.length;
      status.textContent=source.length+' input rows · '+rows.length+' output rows'+(rows.length>100?' · First 100 shown':'');
    }catch(e){if(id===revision)status.textContent='Check data. '+e.message}
  }
  async function load(input,sheetIndex=0){
    const sheet=get('worksheet');
    if(sheet){sheet.replaceChildren();sheet.parentElement.hidden=true}
    const id=++revision;
    source=[];
    clear();
    get('preview').replaceChildren();
    // Controls, canvas nodes, listeners and chart instances belong to the app.
    status.textContent='Reading…';
    try{
      const rows=await read(input,sheetIndex,names=>{
        if(!sheet||id!==revision)return;
        sheet.replaceChildren(...names.map((name,i)=>new Option(name,String(i))));
        sheet.selectedIndex=sheetIndex;
        sheet.parentElement.hidden=names.length<2;
        sheet.onchange=()=>load(input,sheet.selectedIndex);
      });
      if(id!==revision)return;
      table('#preview',rows);
      if(onLoad)await onLoad(structuredClone(rows));
      if(id!==revision)return;
      source=rows;
      await refresh();
    }catch(e){if(id===revision)status.textContent='Check data. '+e.message}
  }
  file.onchange=()=>load(file.files[0]);
  drop.ondragover=e=>e.preventDefault();
  drop.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])};
  get('csv').onclick=()=>downloadCSV('results.csv',result);
  get('excel').onclick=()=>downloadExcel('results.xlsx',result);
  return refresh;
}
window.SpudData=Object.freeze({start,read,table,downloadCSV,downloadExcel,Papa,XLSX,Chart,Regression,stats,sqlite});
