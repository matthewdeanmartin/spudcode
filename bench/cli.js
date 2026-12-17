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
    const first=tests[0];
    const samples=[0,steps.push({args:[]})-1,steps.push({args:[]})-1];
    tests.push({name:'Fresh default samples',pass:rows=>samples.every(i=>first.pass([rows[i]]))&&new Set(samples.map(i=>rows[i].out.trim())).size===3});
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
    tests.push({name,expected,pass:rows=>{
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

function calibratedPassword(){
  const {steps,files,tests}=password(false);
  // Keep the three existing default samples. Test freshness separately on custom letters.
  const distinct=tests[8].pass;
  tests[0]={name:'Default policy and variation',pass:distinct};
  function repeat(index){
    const test=tests[index];
    const ids=[index];
    for(let j=0;j<2;j++)ids.push(steps.push({...steps[index],repeatOf:index})-1);
    const pass=rows=>ids.every(i=>{
      const copy=rows.slice();copy[index]=rows[i];return test.pass(copy);
    });
    return {...test,pass};
  }
  // A one-symbol alphabet has only one correct output.
  for(const i of [1,2,3,4])tests[i]=repeat(i);
  const letters=steps.push({args:['--length','10','--classes','lower']})-1;
  steps.push({...steps[letters],repeatOf:letters});
  tests[8]={name:'Fresh lowercase samples',pass:rows=>{
    const sample=rows.slice(letters,letters+2);
    return sample.every(r=>valid(r)&&/^[a-z]{10}\n?$/.test(r.out))&&sample[0].out.trim()!==sample[1].out.trim();
  }};
  const controls=[
    [['--length','3','--classes','digit,symbol,lower'],s=>s.length===3&&/[0-9]/.test(s)&&/[!@#$%]/.test(s)&&/[a-z]/.test(s)],
    [['--length','12','--classes','lower,digit','--exclude','012345678'],s=>/^[a-z9]{12}$/.test(s)&&s.includes('9')&&/[a-z]/.test(s)],
    [['--length','16','--classes','upper,digit'],s=>/^[A-Z0-9]{16}$/.test(s)&&/[A-Z]/.test(s)&&/\d/.test(s)]
  ];
  for(const [i,[args,accept]] of controls.entries()){
    const index=steps.push({args})-1;
    pair(tests[5+i],rows=>valid(rows[index])&&accept(rows[index].out.replace(/\r?\n$/,'')));
  }
  return {steps,files,tests};
}
function pair(test,positive){
  const rejected=test.pass;
  test.pass=rows=>positive(rows)&&rejected(rows);
  test.paired=true;
}
function calibratedReader(crossFile){
  const result=reader(false),{steps,tests}=result;
  // Plain text isolates paging from the separate whitespace and UTF-8 example.
  result.files['plain.txt']=Array.from({length:16},(_,i)=>'row '+(i+1)).join('\n');
  steps[0].args[0]='plain.txt';
  tests[0].pass=rows=>valid(rows[0])&&rows[0].out.replace(/\r\n/g,'\n').replace(/\n$/,'')===
    Array.from({length:10},(_,i)=>(i+1)+': row '+(i+1)).join('\n');
  const index=steps.push({args:['plain.txt','--page','5','--size','3']})-1;
  const page=rows=>valid(rows[index])&&rows[index].out.replace(/\r\n/g,'\n').replace(/\n$/,'')==='13: row 13\n14: row 14\n15: row 15';
  for(const i of [3,4,5])pair(tests[i],page);
  pair(tests[8],tests[7].pass);
  if(crossFile){
    result.files['other.txt']=Array.from({length:10},(_,i)=>'other '+(i+1)).join('\n');
    const load=steps.push({args:['other.txt','--load','home','--size','2']})-1;
    tests[7].name='Reload saved page with the supplied file and size';
    pair(tests[7],rows=>valid(rows[load])&&rows[load].out.replace(/\r\n/g,'\n').replace(/\n$/,'')==='5: other 5\n6: other 6');
  }
  return result;
}
async function grade(app,project,execute,signal,publicOnly=false,rubric=app==='reader'?'v3':'v2'){
  if(!['v1','v2'].includes(rubric)&&!(app==='reader'&&rubric==='v3'))throw Error('Unknown grading version');
  const {steps,files,tests}=!publicOnly&&rubric!=='v1'?(app==='password'?calibratedPassword():calibratedReader(rubric==='v3')):app==='password'?password(publicOnly):reader(publicOnly);
  // Only fixed arguments and fixture data enter the probe. Validation stays outside Docker.
  const input={command:['python3','-B','../main.py'],files,steps};
  const run=await execute({project,command:"python3 -I -B -c '"+probe.replaceAll("'","'\\''")+"'",
    stdin:JSON.stringify(input)},signal);
  let rows=[];
  try{rows=JSON.parse(run.stdout)}catch{}
  const usable=run.status===0&&Array.isArray(rows)&&rows.length===steps.length&&
    rows.every(r=>typeof r?.out==='string'&&typeof r.err==='string')&&rows.some(r=>valid(r)&&r.out.trim());
  const checks=tests.map(({name,pass,paired})=>{
    const passed=Boolean(usable&&pass(rows));
    return {name,passed,...(!passed&&paired?{diagnostic:'Requires both a valid control and the expected boundary behavior.'}:{})};
  });
  const count=checks.filter(c=>c.passed).length;
  const diagnostic=count<checks.length?(Array.isArray(rows)&&rows.find(r=>r?.err&&r.code!==0&&(publicOnly||/Traceback|timeout|\b\w*(?:Error|Exception):/.test(r.err)))?.err)||run.error||(!usable?'No usable program output.':''):'';
  const silent=publicOnly&&Array.isArray(rows)&&rows.some(r=>r?.code>0&&r.out===''&&r.err==='');
  let comparison='';
  if(publicOnly&&app==='reader'&&process.env.SPUD_OUTPUT_DIFF==='1'&&usable&&!run.truncated){
    const i=checks.findIndex((c,i)=>!c.passed&&valid(rows[i])&&!rows[i].truncated);
    if(i>=0){
      const diff=require('../src/managed/feedback').difference(tests[i].expected,rows[i].out.replace(/\r\n/g,'\n').replace(/\n$/,''),true);
      if(diff)comparison=checks[i].name+' · '+(diff.diff?'Public output (- expected, + actual)\n'+diff.diff:
        'expected '+diff.expectedLines+' lines, got '+diff.actualLines+'. First mismatch on line '+diff.line);
    }
  }
  return {rubric,passed:count===checks.length,checks,summary:count+'/'+checks.length+' CLI checks',
    diagnostic:silent?'Valid public input exited nonzero with empty stdout and stderr. Check for suppressed exceptions in a disposable run.':comparison||diagnostic};
}
function challenge(app,starter,tools){
  const prompt=definitions[app].prompt+(starter?
    ' Keep logic in app.py, use main.py as the entry point and replace tests/test_cli.py with behavioral pytest tests.':
    ' Write pytest tests in test_cli.py.');
  const required=starter?tools.contract.required:['main.py'];
  async function probe(project,execute,signal){
    const result=await grade(app,project,execute,signal,true);
    const failed=result.checks.filter(c=>!c.passed).map(c=>c.name);
    return {ok:result.passed,text:failed.length?'Public CLI examples failed: '+failed.join(', ')+' '+result.diagnostic:result.summary};
  }
  return {prompt,required:'main.py',contract:{required,probe,async check(project,execute,signal){
    let gate='tests',tests;
    if(starter){
      const result=await tools.contract.check(project,execute,signal);
      if(!result.ok)return result;
      gate=result.gate;
      tests=result.tests;
    }
    return {...await probe(project,execute,signal),gate,tests,examples:true};
  }}};
}
module.exports={definitions,challenge,grade};
