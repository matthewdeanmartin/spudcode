'use strict';
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const home=process.env.HOME;
fs.mkdirSync(home,{recursive:true});
const scratch=()=>fs.mkdtempSync('/tmp/check-');
const py=['python3','-I','-B'];
const pw=['pwsh','-NoLogo','-NoProfile','-NonInteractive'];
const sql=[
  ...py,'-c',[
    'import sqlite3,sys,json',
    'db=sqlite3.connect(":memory:")',
    'db.executescript(sys.stdin.read())',
    'query=open(sys.argv[1]).read()',
    'if query.lstrip().lower().startswith(("select", "with")):',
    '    try: db.execute("EXPLAIN "+query)',
    '    except sqlite3.Error as err: sys.exit("Cannot prepare report: "+str(err))',
    'for row in db.execute(query): print(json.dumps(row,separators=(",",":")))',
  ].join('\n')
];
const plans={
  python:{probe:[...py,'-c','import pytest,flask,sys; print(sys.version.split()[0])'],
    syntax:[...py,'-m','py_compile'],run:py},
  javascript:{probe:['node','-e','require("hono");require("node:test");console.log(process.versions.node)'],
    syntax:['node','--check'],run:['node']},
  sqlite:{probe:['sqlite3','--version'],run:sql},
  ruby:{probe:['ruby','-e','require "sinatra/base"; require "minitest"; puts RUBY_VERSION'],
    syntax:['ruby','-c'],run:['ruby']},
  bash:{probe:['bash','-c','bats --version >/dev/null && echo "$BASH_VERSINFO.${BASH_VERSINFO[1]}"'],
    syntax:['bash','-n'],run:['bash','--noprofile','--norc']},
  powershell:{probe:[...pw,'-Command','Import-Module Pester -ErrorAction Stop; $PSVersionTable.PSVersion.ToString()'],
    syntax:[...pw,'-Command','$ErrorActionPreference="Stop"; [void][scriptblock]::Create([IO.File]::ReadAllText((Get-ChildItem *.ps1).FullName))'],
    run:[...pw,'-File']},
};
function invoke(cwd,[cmd,...args],input='',timeout=3000) {
  const start=performance.now();
  const r=spawnSync(cmd,args,{cwd,input,encoding:'utf8',timeout,killSignal:'SIGKILL',maxBuffer:16384});
  return {status:r.status,stdout:r.stdout||'',stderr:r.stderr||'',error:r.error?.code,
    signal:r.signal||undefined,truncated:r.error?.code==='ENOBUFS'||undefined,ms:Math.round(performance.now()-start)};
}
function events(cwd) {
  const file=path.join(cwd,'events.jsonl');
  if (!fs.existsSync(file) || fs.statSync(file).size>65536) return [];
  return fs.readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
}
function publicTests(runs,expected) {
  const cwd=scratch();
  for (const name of ['public_checks.py','conftest.py']) fs.copyFileSync(name,path.join(cwd,name));
  const cases=runs.map((run,i)=>({...run,expected:expected[i]})).filter(r=>!r.unrun);
  fs.writeFileSync(path.join(cwd,'transcripts.json'),JSON.stringify(cases));
  const r=invoke(cwd,['python3','-B','-m','pytest','-q','--tb=no','public_checks.py'],'',10000);
  const out=events(cwd);
  if (![0,1].includes(r.status) || out.length!==cases.length) throw new Error('Public pytest checks unavailable');
  return out;
}
// One test target per isolated invocation. Require positive runner evidence.
function unit({profile,filename,source,unit}) {
  const suites={
    python:['test_unit.py',['python3','-B','-m','pytest','-q','--tb=short'],/\b[1-9]\d* passed\b/],
    javascript:['unit.test.mjs',['node','--test','--test-reporter=tap','unit.test.mjs'],/# pass [1-9]\d*/],
    ruby:['test_unit.rb',['ruby','test_unit.rb'],/[1-9]\d* runs?, [1-9]\d* assertions?, 0 failures, 0 errors, 0 skips/],
    bash:['unit.bats',['bats','--tap','unit.bats'],/^ok \d+ /m],
    powershell:['Unit.Tests.ps1',[...pw,'-Command',
      '$ErrorActionPreference="Stop"; $r=Invoke-Pester ./Unit.Tests.ps1 -Output None -PassThru; if ($r.Result -ne "Passed" -or $r.SkippedCount) { $r.Failed | ForEach-Object { "[-] $($_.Name)"; $_.ErrorRecord.Exception.Message }; exit 1 }; "passed $($r.PassedCount)"'],/^passed [1-9]/m]
  };
  const [testFile,command,positive]=suites[profile];
  const cwd=scratch();
  fs.writeFileSync(path.join(cwd,filename),source);
  fs.writeFileSync(path.join(cwd,testFile),unit);
  if (profile==='python') fs.copyFileSync('conftest.py',path.join(cwd,'conftest.py'));
  if (profile==='javascript') fs.symlinkSync('/opt/managed/node_modules',path.join(cwd,'node_modules'));
  const r=invoke(cwd,command,'',12000);
  if (profile==='python') {
    r.events=events(cwd);
    if (!r.status && (!r.events.length || r.events.some(e=>e.outcome!=='passed'))) r.error='Missing or skipped test';
  }
  if (!r.status && (!positive.test(r.stdout) || /[1-9]\d* skipped\b|# skip\b|# todo (?!0\b)/i.test(r.stdout)))
    r.error='Missing or skipped test';
  return r;
}
// Only inspect project files. Never follow a link or open a special file left by a command.
function discarded(cwd,original){
  const changes=[],seen=new Set();
  let remaining=256;
  function same(file,body){
    const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
    try{
      const stat=fs.fstatSync(fd),expected=Buffer.from(body);
      if(!stat.isFile()||stat.size!==expected.length)return false;
      const buf=Buffer.alloc(expected.length);
      return fs.readSync(fd,buf)===buf.length&&buf.equals(expected);
    }finally{fs.closeSync(fd)}
  }
  function scan(dir,prefix){
    const entries=fs.opendirSync(dir);
    try{
      for(let item;remaining>0&&(item=entries.readSync());){
        remaining--;
        const name=prefix+item.name,file=path.join(dir,item.name);
        if(!prefix&&item.isDirectory()&&['src','test','tests','app','lib','bin','queries'].includes(name)){
          scan(file,name+'/');
          continue;
        }
        if(!item.isFile()||!/^[\w][\w.-]{0,89}\.(py|js|mjs|cjs|html|css|rb|sh|bats|ps1|sql|txt|json|md|csv|tsv|toml)$/i.test(item.name))continue;
        seen.add(name);
        if(!Object.hasOwn(original,name))changes.push({path:name,action:'created'});
        else if(!same(file,original[name]))changes.push({path:name,action:'modified'});
      }
    }finally{entries.closeSync()}
  }
  try{
    if(!fs.lstatSync(cwd).isDirectory())return;
    scan(cwd,'');
    if(remaining)for(const name of Object.keys(original))if(!seen.has(name))changes.push({path:name,action:'removed'});
    return changes.length?changes.slice(0,12):undefined;
  }catch{return}
}
function execute(job) {
  const {profile,filename,source,inputs}=job;
  if (!Object.hasOwn(plans,profile)) throw new Error('Unknown profile');
  const plan=plans[profile];
  if (job.probe) {
    const cwd=scratch();
    fs.writeFileSync(path.join(cwd,'probe'),'ok');
    const r=invoke(__dirname,plan.probe,'',8000);
    if (r.status!==0) throw new Error(r.stderr || 'Failed probe');
    return {version:r.stdout.trim().split(/\s/)[0]};
  }
  if (job.project) {
    // No mounted host path. Every invocation receives a fresh file snapshot.
    const cwd='/tmp/project';
    fs.mkdirSync(cwd);
    for (const [name,body] of Object.entries(job.project)) {
      const parts=name.split('/');
      const leaf=parts.pop();
      if (parts.length>1||(parts.length&&!['src','test','tests','app','lib','bin','queries'].includes(parts[0]))||
          !/^[a-z0-9_][a-z0-9_.-]{0,95}$/i.test(leaf)||leaf==='node_modules')throw Error('Invalid file');
      if(parts.length)fs.mkdirSync(path.join(cwd,parts[0]),{recursive:true});
      fs.writeFileSync(path.join(cwd,name),body,{flag:'wx'});
    }
    if(profile==='javascript') fs.symlinkSync('/opt/managed/node_modules',path.join(cwd,'node_modules'));
    if (job.command!==undefined){
      const cmd=job.command;
      if(typeof cmd!=='string'||!cmd.trim()||cmd.includes('\0')||Buffer.byteLength(cmd)>65536)throw Error('Expected command text up to 64 KiB');
      const argv={
        bash:['bash','--noprofile','--norc','-c',cmd],
        python_c:['python3','-B','-c',cmd],
        node_e:['node','-e',cmd],
        powershell:[...pw,'-Command',"$ErrorActionPreference='Stop'; $PSNativeCommandUseErrorActionPreference=$true;\n"+cmd]
      };
      const shell=job.shell??'bash';
      if(!Object.hasOwn(argv,shell))throw Error('Unknown shell');
      const result=invoke(cwd,argv[shell],job.stdin,12000);
      if(job.shell)result.discarded=discarded(cwd,job.project);
      return result;
    }
    if (!Object.hasOwn(job.project,job.path)) throw Error('Unknown file');
    // Match project tests and CLI probes. Keep isolated mode for worker internals.
    const runtime=profile==='python'?['python3','-B']:plan.run;
    const steps=job.steps??[job],results=[],deadline=Date.now()+12000;
    if(!Array.isArray(steps)||!steps.length||steps.length>5)throw Error('Expected 1–5 steps');
    for(const step of steps){
      const args=step.argv??[];
      if(!Array.isArray(args)||args.length>64||args.some(a=>typeof a!=='string'||a.includes('\0'))||
          Buffer.byteLength(JSON.stringify(args))>16384)throw Error('Invalid argument vector');
      const left=deadline-Date.now();
      const r=left>0?invoke(cwd,[...runtime,job.path,...args],step.stdin,left):{error:'ETIMEDOUT'};
      results.push(r);
      if(r.error||r.signal)break;
    }
    const changes=discarded(cwd,job.project);
    return job.steps?{steps:results,discarded:changes}:{...results[0],discarded:changes};
  }
  if (!/^[a-z_][a-z0-9_]*\.[a-z0-9]+$/i.test(filename) || Buffer.byteLength(source)>65536) throw new Error('Bad input');
  if (job.inspect) {
    if (profile!=='python') return {};
    const r=spawnSync('python3',['-I','-B','inspect_source.py'],{
      input:JSON.stringify(job),encoding:'utf8',timeout:4000,maxBuffer:512*1024});
    if (r.status!==0) throw new Error('Python inspection failed');
    return JSON.parse(r.stdout);
  }
  if (job.unit) return unit(job);
  function run(args,input) {
    const cwd=scratch();
    fs.writeFileSync(path.join(cwd,filename),source);
    return invoke(cwd,profile==='powershell' && args===plan.syntax ? args : [...args,filename],input);
  }
  if (job.compile && plan.syntax) {
    const r=run(plan.syntax);
    if (r.error) throw new Error(r.error);
    if (r.status!==0) return {diagnostic:r.stderr.slice(-600)||'Syntax check failed'};
  }
  if (!job.dag) return inputs.map(input=>run(plan.run,input));
  let timeouts=0;
  const start=measure().cpuMs;
  const runs=inputs.map(input=>{
    if (timeouts>=2 || measure().cpuMs-start>=8000) return {unrun:true};
    const r=run(plan.run,input);
    if (r.error==='ETIMEDOUT') timeouts++;
    return r;
  });
  return {runs,events:profile==='python'?publicTests(runs,job.expected):undefined};
}
function measure() {
  const cpu=fs.readFileSync('/sys/fs/cgroup/cpu.stat','utf8').match(/usage_usec (\d+)/);
  return {cpuMs:Number(cpu[1])/1000,peakBytes:Number(fs.readFileSync('/sys/fs/cgroup/memory.peak','utf8'))};
}
const result=execute(JSON.parse(fs.readFileSync(0,'utf8')));
process.stdout.write(JSON.stringify({result,...measure()}));
