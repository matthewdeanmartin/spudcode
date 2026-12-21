'use strict';
const X=require('@e965/xlsx'),{zipSync,unzipSync,strToU8,strFromU8}=require('fflate');
const $=id=>document.getElementById(id);
const tasks=[];
function add(title,guide,example,process,settings){tasks.push({title,guide,example,process,settings})}
const example=(name,text)=>new File([text],name);
const fail=text=>{throw Error(text)};
function unpack(bytes){
  let size=0,count=0;
  return unzipSync(bytes,{filter(f){
    if((size+=f.originalSize)>32*1024*1024||++count>1500||/(^|\/)\.\.(\/|$)|\\|vbaProject|embeddings\//i.test(f.name))fail('Unsupported attachment or large archive.');
    return true;
  }});
}
async function table(file,required=[],worksheet=''){
  if(!file||!/\.(csv|xlsx)$/i.test(file.name))fail('Choose a CSV or XLSX table.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes[0]===80&&bytes[1]===75)unpack(bytes);
  const book=X.read(bytes,{type:'array',raw:true,codepage:65001,cellFormula:false,sheetRows:10002});
  const sheet=book.Sheets[worksheet||book.SheetNames[0]];
  if(!sheet||!sheet['!ref'])fail('Missing worksheet or header in '+file.name);
  const range=X.utils.decode_range(sheet['!ref']);
  if(range.e.c>99||range.e.r>10000||(range.e.r+1)*(range.e.c+1)>200000)fail('Limit each table to 10,000 rows, 100 columns and 200,000 cells.');
  const [header,...rows]=X.utils.sheet_to_json(sheet,{header:1,raw:false,defval:'',blankrows:true});
  const names=header.map(s=>String(s).trim().toLowerCase());
  if(names.includes('')||new Set(names).size!==names.length||required.some(k=>!names.includes(k)))fail(file.name+' needs unique headers including '+required.join(', '));
  return rows.map((row,i)=>({...Object.fromEntries(names.map((key,j)=>[key,String(row[j]).trim()])),_source:file.name+' #'+(range.s.r+i+2)}));
}
function workbook(sheets){
  const wb=X.utils.book_new();
  for(const [name,rows] of Object.entries(sheets)){
    const sheet=X.utils.json_to_sheet(rows);
    X.utils.book_append_sheet(wb,sheet,name);
  }
  return X.write(wb,{type:'array',bookType:'xlsx'});
}
function report(sheets){
  const bytes=workbook(sheets);
  const check=X.read(bytes);
  const preview=Object.entries(sheets).map(([name,rows])=>{
    const actual=X.utils.sheet_to_json(check.Sheets[name]);
    if(actual.length!==rows.length)fail('Could not verify '+name);
    return name+' · '+rows.length+' rows\n'+rows.slice(0,5).map(row=>JSON.stringify(row)).join('\n');
  }).join('\n\n');
  return {name:'results.xlsx',bytes,preview};
}
function cents(amount){
  const s=amount.replace(/,/g,'');
  if(!/^-?\d+(?:\.\d{1,2})?$/.test(s)||!/^[-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount))fail('Invalid amount '+amount);
  const n=Math.round(Number(s)*100);
  if(!Number.isSafeInteger(n)||Math.abs(n)>1e11)fail('Amount is too large.');
  return n;
}
add('Markdown handbook editor','Choose Markdown files. Normalize heading spacing and report skipped levels and missing local links.',
  ()=>[example('guide.md','#   Guide\n###  Topic\nSee [missing](missing.md)\n> #  Keep')],
  async files=>{
    const out={},issues=[];
    for(const file of files){
      if(!/^[^/\\]+\.md$/i.test(file.name)||Object.hasOwn(out,file.name))fail('Choose distinct Markdown filenames.');
      let fence='',level=0;
      const text=(await file.text()).split('\n').map((line,i)=>{
        const delimiter=line.match(/^ {0,3}(\x60{3,}|~{3,})/);
        if(delimiter){if(!fence)fence=delimiter[1];else if(delimiter[1].startsWith(fence))fence='';return line}
        if(fence||/^\s*>/.test(line))return line;
        for(const m of line.matchAll(/\]\(([^)#\s]+)/g)){
          if(!/^[a-z]+:/i.test(m[1])&&!files.some(f=>f.name===m[1].replace(/^\.\//,'')))issues.push(file.name+' line '+(i+1)+' · missing '+m[1]);
        }
        return line.replace(/^(#{1,6})[ \t]+/,(_,h)=>{
          if(h.length>level+1)issues.push(file.name+' line '+(i+1)+' · heading level skipped');
          level=h.length;return h+' ';
        });
      }).join('\n');
      out[file.name]=strToU8(text);
    }
    out['report.txt']=strToU8(issues.join('\n')||'No issues found');
    return {name:'handbook.zip',bytes:zipSync(out),preview:strFromU8(out['report.txt'])};
  });
add('Spreadsheet reconciliation','Select two tables. Name one payments.csv or payments.xlsx. Both need id and amount columns. Rows are grouped by exact ID. Duplicate IDs need review.',
  ()=>[example('invoices.csv','id,amount\n001,14.85\n002,10\n003,9'),example('payments.csv','id,amount\n003,1\n001,14.85\n003,8')],
  async files=>{
    if(files.length!==2||files.filter(f=>/payment/i.test(f.name)).length!==1)fail('Select invoices and one payments file.');
    const groups=new Map(),sheets={Matched:[],Missing:[],Duplicates:[],Differences:[]};
    for(const file of files)for(const row of await table(file,['id','amount'])){
      const group=groups.get(row.id)||[];
      group.push({...row,side:/payment/i.test(file.name)?'payment':'invoice',cents:cents(row.amount)});
      groups.set(row.id,group);
    }
    for(const [id,rows] of groups){
      const duplicate=new Set(rows.map(r=>r.side)).size<rows.length;
      const key=duplicate?'Duplicates':!id||rows.length===1?'Missing':rows[0].cents===rows[1].cents?'Matched':'Differences';
      sheets[key].push(...rows);
    }
    return report(sheets);
  });
add('Workbook consolidation','Choose monthly tables with department and amount columns. Enter an optional exact worksheet name, or leave blank for the first sheet.',
  ()=>[example('Jan.csv','department,amount\nWest,10.50'),example('Feb.csv','amount,department\n2.50,West\n8,East')],
  async(files,sheet)=>{
    const sums=new Map(),rows=[];
    for(const file of files)for(const row of await table(file,['department','amount'],sheet.trim())){
      if(!row.department)fail('Missing department at '+row._source);
      const n=cents(row.amount),total=(sums.get(row.department)||0)+n;
      if(!Number.isSafeInteger(total))fail('Total exceeds exact integer range.');
      sums.set(row.department,total);rows.push({...row,cents:n});
    }
    return report({Summary:[...sums].map(([department,n])=>({department,cents:n,total:n/100})),Sources:rows});
  },'');
add('Mailing-list cleanup','Choose a table with name and email columns. Keep unique valid addresses. Send all duplicates and invalid rows to a separate report.',
  ()=>[example('contacts.csv','name,email\nZoë,zoe@example.com\nBob,bad\nJill,j@example.com\nJohn,J@example.com')],
  async([file])=>{
    const rows=await table(file,['name','email']),counts=new Map(),clean=[],exceptions=[];
    for(const row of rows){
      row.email=row.email.toLowerCase();counts.set(row.email,(counts.get(row.email)||0)+1);
    }
    for(const row of rows){
      const reason=!row.name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)?'invalid':counts.get(row.email)>1?'duplicate':'';
      if(reason)exceptions.push({...row,reason});else clean.push(row);
    }
    function csv(list){
      const safe=list.map(o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,/^[=+@\-\t\r]/.test(v)?"'"+v:v])));
      return strToU8('\ufeff'+X.utils.sheet_to_csv(X.utils.json_to_sheet(safe)));
    }
    return {name:'contacts.zip',bytes:zipSync({'clean.csv':csv(clean),'exceptions.csv':csv(exceptions)}),preview:clean.length+' accepted, '+exceptions.length+' exceptions\n'+JSON.stringify(exceptions.slice(0,5))};
  });
require('./office-word')({add,example,table,unpack,fail});
require('./office-pdf')({add,example,table,report,fail});
let result,busy=false;
function reset(){
  result=null;$('save').disabled=true;$('run').disabled=busy||!$('files').files.length;
  for(const name of ['preview','status','error'])$(name).textContent='';
}
function select(){
  reset();const t=tasks[$('task').selectedIndex];
  $('guide').textContent=t.guide;$('options').hidden=t.settings===undefined;$('settings').value=t.settings||'';
  $('files').value='';
  reset();
}
async function run(sample){
  if(busy)return;
  busy=true;reset();
  const t=tasks[$('task').selectedIndex];
  const controls=['task','files','settings','sample'];
  controls.forEach(id=>$(id).disabled=true);
  try{
    $('status').textContent='Preparing preview…';
    const files=sample?await t.example():Array.from($('files').files);
    if(!files.length||files.length>20||files.reduce((sum,f)=>sum+f.size,0)>8388608)fail('Select up to 20 files and 8 MiB.');
    result=await t.process(files,$('settings').value);
    $('preview').textContent=result.preview.slice(0,6000);
    $('status').textContent=(sample?'Example · ':'')+files.map(f=>f.name).join(', ')+' → '+result.name;
    $('save').disabled=false;
  }catch(e){$('error').textContent=e.message;$('status').textContent=''}
  finally{busy=false;controls.forEach(id=>$(id).disabled=false);$('run').disabled=!$('files').files.length}
}
tasks.forEach(t=>$('task').add(new Option(t.title)));
$('task').onchange=select;$('settings').oninput=$('files').onchange=reset;
$('sample').onclick=()=>run(true);$('run').onclick=()=>run(false);
$('save').onclick=()=>{
  if(!result)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([result.bytes]));
  a.download=result.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
select();
