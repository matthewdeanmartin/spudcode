'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {testReport}=require('./workflow');

// The host owns commands and layout. No model-generated shell interpolation.
const py='python3 -B -m pytest -q --tb=short tests';
const js='node --test --test-reporter=tap test/*.test.mjs';
const definitions=[
  ['python-cli','Python command line','python','main.py','tests/test_cli.py',
    'argparse entry point, app.py for logic, pytest in tests/',
    'python3 -m compileall -q main.py app.py tests',py,'app.py'],
  ['flask','Flask web service','python','app/__init__.py','tests/test_app.py',
    'App factory in app/, pytest with Flask test client',
    'python3 -m compileall -q app tests',py],
  ['browser','Browser application','javascript','index.html','test/app.test.mjs',
    'Vanilla HTML and ES modules. DOM in src/main.mjs, pure logic in src/, node:test in test/',
    'grep -q "src/main.mjs" index.html && for f in src/*.mjs; do node --check "$f" || exit 1; done',js,'src/main.mjs'],
  ['hono','Hono HTTP API','javascript','src/index.mjs','test/app.test.mjs',
    'Export a Hono app. Use app.request in node:test without a server',
    'for f in src/*.mjs; do node --check "$f" || exit 1; done',js],
  ['sinatra','Sinatra web service','ruby','app.rb','test/app_test.rb',
    'Sinatra::Base in app.rb and Rack::Test with Minitest',
    'ruby -c app.rb',`ruby -e 'Dir["test/**/*_test.rb"].sort.each { |f| require_relative f }'`],
  ['bash','Bash utility','bash','bin/main.sh','test/main.bats',
    'Entry in bin/, functions in lib/, Bats checks in test/',
    'for f in bin/*.sh lib/*.sh; do bash -n "$f" || exit 1; done','bats --tap test','lib/app.sh'],
  ['powershell','PowerShell command','powershell','src/Invoke-Task.ps1','tests/Invoke-Task.Tests.ps1',
    'Verb-Noun functions in src/ and Pester *.Tests.ps1 in tests/',
    `pwsh -NoProfile -NonInteractive -Command '$ErrorActionPreference="Stop"; Get-ChildItem src/*.ps1 | ForEach-Object { [void][scriptblock]::Create((Get-Content -Raw $_.FullName)) }'`,
    `pwsh -NoProfile -NonInteractive -Command 'Invoke-Pester -Path tests -CI'`],
  ['sqlite','SQLite report','sqlite','queries/report.sql','tests/expected.txt',
    'Schema and seed data feed a query. Compare one JSON array per row',
    'sqlite3 -bail :memory: < schema.sql',null,'schema.sql','tests/seed.sql']
];
function describe([id,title,stack,entry,test,guide,syntax,command,...extra]){
  return {id,title,stack,entry,test,guide,syntax,command,required:[entry,test,...extra]};
}
const catalog=definitions.map(describe);
function get(id){
  const item=catalog.find(t=>t.id===id);
  if(!item)throw Error('Unknown template. Use --templates');
  return item;
}
function filesFor(id){
  const root=path.join(__dirname,'../../templates',get(id).id);
  const items=fs.readdirSync(root,{recursive:true,withFileTypes:true});
  return Object.fromEntries(items.filter(d=>d.isFile()).map(d=>{
    const file=path.join(d.parentPath,d.name);
    return [path.relative(root,file).split(path.sep).join('/'),fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')];
  }));
}
function scaffold(id){
  const files=filesFor(id);
  const dirs=[...new Set(Object.keys(files).filter(n=>n.includes('/')).map(n=>n.split('/')[0]))];
  const {Project}=require('./project');
  const project=new Project(dirs);
  project.replace(files);
  return project;
}
function contractFor(id){
  const t=get(id);
  async function check(project,execute,signal,only='all'){
    const missing=t.required.filter(name=>!project[name]?.trim());
    if(missing.length)return {ok:false,gate:'layout',text:'Missing or empty: '+missing.join(', ')};
    if(only==='layout')return {ok:true,gate:only,text:'Required files present'};
    if(only!=='tests'){
      const r=await execute({project,command:t.syntax},signal);
      if(r.status!==0||r.error)return {ok:false,gate:'syntax',text:'Build failed · '+(r.stderr||r.stdout||r.error||'Check the entry point').slice(-950)};
      if(only==='syntax')return {ok:true,gate:only,text:'Build passed'};
    }
    if(t.stack==='sqlite'){
      const r=await execute({project,path:t.entry,stdin:project['schema.sql']+'\n'+project['tests/seed.sql']},signal);
      const actual=r.stdout.trim(),expected=project[t.test].trim();
      const ok=r.status===0&&!r.error&&actual===expected;
      return {ok,gate:'tests',text:ok?'Rows match':(r.stderr||r.error||require('./runtime-diagnostics').rowDifference(expected,actual)).slice(-950)};
    }
    const run=await execute({project,command:t.command},signal);
    const result=await require('./runtime-diagnostics').diagnose(t,project,run,testReport(t.stack,run),execute,signal);
    return {...result,gate:'tests'};
  }
  const baseline={files:filesFor(id)};
  async function probe(project,execute,signal){
    if(id!=='python-cli')return check(project,execute,signal,'syntax');
    const r=await execute({project,command:"python3 -B -c 'import main; assert callable(main.main)'"},signal);
    return {ok:r.status===0&&!r.error,text:(r.stderr||r.stdout||r.error||'').slice(-600)};
  }
  return {...t,baseline,probe,async check(project,execute,signal,only='all'){
    const result=await check(project,execute,signal,only);
    if(!result.ok||only!=='all')return result;
    const implementation=Object.keys(project).some(n=>
      !/^(tests?\/|spec\/)/.test(n)&&n!==t.test&&
      /\.(?:py|js|mjs|cjs|html|css|rb|sh|ps1|sql)$/i.test(n)&&
      project[n].trim()!==(baseline.files[n]||'').trim());
    if(!implementation)return {ok:false,gate:'scaffold',text:'Scaffold ready. No implementation change yet. Add the requested behavior and tests.'};
    const changedTests=Object.keys(project).some(n=>
      (n===t.test||/^(tests?|spec)\//.test(n))&&project[n].trim()!==(baseline.files[n]||'').trim());
    if(!changedTests)return {...result,gate:'smoke',text:'Only the starter checks ran. Add tests for the requested behavior.'};
    return {...result,text:'Project checks passed. Review requested behavior separately. '+result.text};
  }};
}
module.exports={catalog,get,filesFor,contractFor,scaffold};
