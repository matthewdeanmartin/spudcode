'use strict';
// Compare one document with the long text in each spreadsheet row, using a model on this computer.
// Confidential by design. localPort rejects every address except 127.0.0.1 and there is no hosted option.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {parseArgs}=require('node:util');
const XLSX=require('@e965/xlsx'),Papa=require('papaparse');
const {localPort,request}=require('../../src/spud/local-http');
const {LocalModel}=require('../../src/spud/model');
const {rank,words}=require('../../ui/reader-rank');

const usage=`node examples/job-match/match.cjs jobs.xlsx --about resume.txt [options]

  --text NAME        Column with the long description. Default: the longest column
  --title NAME       Column with the title. Default: a column named like "title"
  --where COL=TEXT   Keep rows whose column contains TEXT. Repeat to narrow further
  --limit N          Rows to send to the model, best word matches first. Default 20
  --endpoint URL     Default http://127.0.0.1:8080/v1. Other computers are refused
  --model ID         Needed when the server offers several models`;
const system='You compare a job description with a resume. List up to six of the most important requirements stated in the job description. Never add your own. '+
  'For each one, copy the words from the resume that show it. If the resume does not show it, leave evidence empty and set met to false. Never guess.';
const schema={type:'object',additionalProperties:false,required:['requirements'],properties:{requirements:{type:'array',minItems:1,maxItems:6,
  items:{type:'object',additionalProperties:false,required:['need','evidence','met'],properties:{
    need:{type:'string',maxLength:120},evidence:{type:'string',maxLength:160},met:{type:'boolean'}}}}}};

function read(file){
  const bytes=fs.readFileSync(file);
  let grid;
  if(/\.xls[xm]$/i.test(file)){
    const book=XLSX.read(bytes,{type:'buffer',cellFormula:false,cellHTML:false});
    grid=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,raw:false,defval:'',blankrows:false});
  }else{
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{text=new TextDecoder('windows-1252').decode(bytes)}
    grid=Papa.parse(text.replace(/^\ufeff/,''),{skipEmptyLines:'greedy'}).data;
  }
  if(grid.length<2)throw Error('Include a header row and at least one data row.');
  return {columns:grid[0].map((h,i)=>String(h).replace(/\s+/g,' ').trim()||'Column '+(i+1)),rows:grid.slice(1).map(r=>r.map(v=>String(v??'')))};
}
function column(columns,name){
  const i=columns.findIndex(c=>c.toLowerCase()===name.toLowerCase());
  if(i<0)throw Error('No column named '+name+'. Found: '+columns.join(', '));
  return i;
}
// Code checks both ends. A requirement must use the job's own words, and a claim counts only if its quote is in the resume.
function verdict(answer,about,job){
  const flat=s=>s.toLowerCase().replace(/[^a-z0-9+#]+/g,' ').trim(),source=' '+flat(about)+' ';
  const met=[],missing=[],stated=new Set(words(job));
  for(const {need,evidence,met:claimed} of answer.requirements){
    const terms=words(need);
    if(/^\W*(?:no|not)\b/i.test(need)||!terms.length||terms.filter(w=>stated.has(w)).length*2<terms.length)continue;
    const quote=flat(evidence);
    (claimed&&quote&&source.includes(' '+quote+' ')?met:missing).push(need.trim());
  }
  if(!met.length&&!missing.length)throw Error('The model listed no requirements from this row.');
  return {met,missing};
}
async function judge({port,id,about,title,text,signal}){
  const {status,body}=await request(port,{model:id,temperature:0,max_tokens:700,stream:false,
    response_format:{type:'json_schema',json_schema:{name:'match',strict:true,schema}},
    // The resume comes first so the server can reuse that part of the prompt for every row.
    messages:[{role:'system',content:system},{role:'user',content:'RESUME\n'+about+'\n\nJOB DESCRIPTION\n'+title+'\n'+text}]},signal);
  if(status!==200)throw Error('Local model failed ('+status+'): '+String(body.error?.message||'no answer').slice(0,200));
  if(body.choices[0].finish_reason==='length')throw Error('The answer was cut off.');
  return verdict(JSON.parse(body.choices[0].message.content),about,title+'\n'+text);
}
async function main(argv=process.argv.slice(2),log=console.log){
  const {values:o,positionals:[file]}=parseArgs({args:argv,allowPositionals:true,options:{about:{type:'string'},text:{type:'string'},title:{type:'string'},
    where:{type:'string',multiple:true,default:[]},limit:{type:'string',default:'20'},endpoint:{type:'string',default:'http://127.0.0.1:8080/v1'},model:{type:'string'}}});
  if(!file||!o.about)throw Error(usage);
  const port=localPort(o.endpoint),limit=Number(o.limit);
  if(!Number.isInteger(limit)||limit<1)throw Error('Use a whole number for --limit.');
  const about=fs.readFileSync(o.about,'utf8').trim();
  if(!about||about.includes('\0'))throw Error('Save the resume as plain text first.');
  let {columns,rows}=read(file);
  const total=rows.length,size=columns.map((_,i)=>rows.reduce((n,r)=>n+(r[i]||'').length,0));
  const text=o.text?column(columns,o.text):size.indexOf(Math.max(...size));
  const title=o.title?column(columns,o.title):Math.max(0,columns.findIndex(c=>/title/i.test(c)));
  for(const rule of o.where){
    const at=rule.indexOf('=');
    if(at<1)throw Error('Write --where as COLUMN=TEXT.');
    const i=column(columns,rule.slice(0,at)),want=rule.slice(at+1).toLowerCase();
    rows=rows.filter(r=>(r[i]||'').toLowerCase().includes(want));
  }
  const ranks=rank(rows.map(r=>r[title]+'\n'+r[text]),about);
  const queue=rows.map((row,i)=>({row,...ranks[i]})).sort((a,b)=>b.score-a.score).slice(0,limit);
  const id=await new LocalModel(o.endpoint,o.model).connect(AbortSignal.timeout(10000));
  const base=path.join(path.dirname(path.resolve(file)),path.parse(file).name+'.matches'),saved=base+'.jsonl',done=new Map();
  if(fs.existsSync(saved))for(const line of fs.readFileSync(saved,'utf8').split('\n')){
    try{const r=JSON.parse(line);done.set(r.key,r)}catch{/* A stopped run can leave a partial last line. */}
  }
  log(total+' rows, '+rows.length+' after filters. Checking '+queue.length+' with '+id+' on this computer.');
  let spent=0,asked=0;
  for(const [i,item] of queue.entries()){
    const key=createHash('sha256').update(JSON.stringify([id,system,about,item.row[title],item.row[text]])).digest('hex');
    if(!done.has(key)){
      const started=Date.now();
      let result;
      try{result=await judge({port,id,about,title:item.row[title],text:item.row[text],signal:AbortSignal.timeout(900000)})}
      catch(e){
        if(e.code==='ECONNREFUSED'||e.code==='ECONNRESET')throw Error('The local model stopped. Restart it and run the same command to continue.');
        result={error:e.message.slice(0,200)};
      }
      spent+=Date.now()-started;asked++;
      // Failed rows are retried on the next run.
      if(!result.error)fs.appendFileSync(saved,JSON.stringify({key,...result})+'\n',{mode:0o600});
      done.set(key,result);
    }
    const left=queue.length-i-1;
    log((i+1)+'/'+queue.length+(asked&&left?' · about '+Math.ceil(spent/asked*left/60000)+' min left':''));
    Object.assign(item,done.get(key));
  }
  const share=r=>r.error?-1:r.met.length/(r.met.length+r.missing.length);
  queue.sort((a,b)=>share(b)-share(a)||b.score-a.score);
  const safe=v=>/^\s*[=+@-]/.test(v)?"'"+v:v;
  const out=[['Fit','Shown in resume','Not shown in resume','Words in common',...columns],...queue.map(r=>[
    r.error?'Failed':r.met.length+' of '+(r.met.length+r.missing.length),r.error||r.met.join('; '),r.error?'':r.missing.join('; '),r.words.join(', '),...columns.map((_,i)=>r.row[i]||'')])];
  fs.writeFileSync(base+'.csv','\ufeff'+Papa.unparse(out.map(r=>r.map(safe))),{mode:0o600});
  log('Saved '+base+'.csv. Open it in the Row reader. Check the job text before you rule anything out.');
  return base+'.csv';
}
module.exports={main,verdict,read};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
