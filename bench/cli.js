'use strict';
const fs=require('node:fs'),path=require('node:path');
const probe=fs.readFileSync(path.join(__dirname,'cli-probe.py'),'utf8');
const definitions={
  password:{
    title:'Password generator',
    prompt:'Create a Python password generator CLI in main.py. Use secrets for randomness. '+
      'Arguments: --length N (default 16), --classes LIST (default lower,upper,digit,symbol), --exclude TEXT (default empty). '+
      'LIST is comma-separated. Use only selected classes and include at least one character from each after excluding every character in TEXT. '+
      'Use ASCII a-z, A-Z, 0-9, and exactly !@#$% for symbols. Print just one password. '+
      'Reject unknown classes or impossible policies with a nonzero exit, no traceback and empty stdout.'
  },
  reader:{
    title:'CLI reader',
    prompt:'Create a Python text reader CLI in main.py: FILE [--page N] [--size N] [--save NAME | --load NAME]. '+
      'Read UTF-8. Page and size are positive, default page 1 and size 10. Print just the requested page, each line formatted "N: text" with absolute 1-based line numbers, including blank lines. '+
      'A page beyond EOF succeeds with empty output. --save shows the page and stores its number by name in bookmarks.json beside main.py, preserving other names. '+
      '--load uses that saved page in a later invocation with the supplied FILE and size. Reject invalid numbers and unknown bookmarks with nonzero exit, no traceback and empty stdout. The working directory can differ from the script directory.'
  }
};
const pools={lower:'abcdefghijklmnopqrstuvwxyz',upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',digit:'0123456789',symbol:'!@#$%'};
const valid=r=>r?.code===0;
const rejected=r=>Number.isInteger(r?.code)&&r.code>0&&r.out===''&&!/Traceback|SyntaxError|IndentationError/.test(r.err);
function password(publicOnly){
  const steps=[],tests=[];
  const add=(name,n,classes,exclude='',bad=false,defaults=false)=>{
    const args=defaults?[]:['--length',String(n),'--classes',classes,...(exclude?['--exclude',exclude]:[])];
    const i=steps.push({args})-1;
    tests.push({name,pass:rows=>{
      const r=rows[i];
      if(bad)return rejected(r);
      if(!valid(r))return false;
      const s=r.out.replace(/\r?\n$/,'');
      const sets=classes.split(',').map(k=>pools[k]);
      return s.length===n&&[...s].every(c=>!exclude.includes(c)&&sets.some(set=>set.includes(c)))&&sets.every(set=>[...s].some(c=>set.includes(c)));
    }});
  };
  const all='lower,upper,digit,symbol';
  add('Default policy',16,all,'',false,true);
  add('Digits only',publicOnly?6:13,'digit');
  if(!publicOnly){
    add('Every selected class at minimum length',4,all);
    add('Letters only',37,'upper,lower');
    add('Exclusions leave one symbol',7,'symbol','!@#$');
    add('Impossible length',2,'digit,symbol,lower','',true);
    add('Empty required class',12,'lower,digit',pools.digit,true);
    add('Unknown class',16,'upper,other','',true);
    const samples=[0,steps.push({args:[]})-1,steps.push({args:[]})-1];
    tests.push({name:'Fresh default samples',pass:rows=>samples.every(i=>tests[0].pass([rows[i]]))&&new Set(samples.map(i=>rows[i].out.trim())).size===3});
  }
  return {files:{},steps,tests};
}
function reader(publicOnly){
  const lines=Array.from({length:23},(_,i)=>'row '+(i+1));
  lines[0]='Café';lines[4]='';lines[5]='  indented';lines[6]='日本語';
  const file='test book.txt',files={[file]:lines.join('\n')},steps=[],tests=[];
  const add=(name,page,size,flags=[],bad=false)=>{
    const args=[file,...(page==null?[]:['--page',String(page)]),...(size==null?[]:['--size',String(size)]),...flags];
    const i=steps.push({args})-1;
    const start=((page??(flags[0]==='--load'?3:1))-1)*(size??10);
    const expected=lines.slice(start,start+(size??10)).map((s,j)=>(start+j+1)+': '+s).join('\n');
    tests.push({name,pass:rows=>{
      const r=rows[i];
      if(bad)return rejected(r);
      return valid(r)&&(!flags.includes('--save')||r.bookmark)&&r.out.replace(/\r\n/g,'\n').replace(/\n$/,'')===expected;
    }});
  };
  add('First page defaults',null,null);
  add('Numbered page with blank and Unicode lines',2,4);
  if(!publicOnly){
    add('Partial last page',3,10);
    add('Beyond EOF',8,4);
    add('Invalid page',0,3,[],true);
    add('Invalid size',1,0,[],true);
    add('Save and render',3,3,['--save','home']);
    steps.push({args:[file,'--page','2','--size','3','--save','away']});
    add('Reload named page in another process',null,3,['--load','home']);
    add('Unknown bookmark',null,3,['--load','missing'],true);
  }
  return {files,steps,tests};
}
async function grade(app,project,execute,signal,publicOnly=false){
  const {steps,files,tests}=app==='password'?password(publicOnly):reader(publicOnly);
  // Only fixed arguments and fixture data enter the probe. Validation stays outside Docker.
  const input={command:['python3','-B','../main.py'],files,steps};
  const run=await execute({project,command:"python3 -I -B -c '"+probe.replaceAll("'","'\\''")+"'",
    stdin:JSON.stringify(input)},signal);
  let rows=[];
  try{rows=JSON.parse(run.stdout)}catch{}
  const usable=run.status===0&&Array.isArray(rows)&&rows.length===steps.length&&
    rows.every(r=>typeof r?.out==='string'&&typeof r.err==='string')&&rows.some(r=>valid(r)&&r.out.trim());
  const checks=tests.map(({name,pass})=>({name,passed:Boolean(usable&&pass(rows))}));
  const count=checks.filter(c=>c.passed).length;
  const diagnostic=publicOnly&&count<checks.length?rows?.find?.(r=>r.err)?.err||run.error||'':'';
  return {passed:count===checks.length,checks,summary:count+'/'+checks.length+' CLI checks',diagnostic};
}
function challenge(app,starter,tools){
  const prompt=definitions[app].prompt+(starter?
    ' Keep logic in app.py, use main.py as the entry point and replace tests/test_cli.py with behavioral pytest tests.':
    ' Write pytest tests in test_cli.py.');
  const required=starter?tools.contract.required:['main.py'];
  return {prompt,required:'main.py',contract:{required,async check(project,execute,signal){
    let gate='tests';
    if(starter){
      const result=await tools.contract.check(project,execute,signal);
      if(!result.ok)return result;
      gate=result.gate;
    }
    const result=await grade(app,project,execute,signal,true);
    const failed=result.checks.filter(c=>!c.passed).map(c=>c.name);
    return {ok:result.passed,gate,text:failed.length?'Public CLI examples failed: '+failed.join(', ')+' '+result.diagnostic:result.summary};
  }}};
}
module.exports={definitions,challenge,grade};
