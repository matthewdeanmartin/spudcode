'use strict';
const {assertion}=require('../managed/feedback');
// Fixed sandbox commands. No user path interpolation, network, plugins or autofix.
const commands={
  'python-cli':'ruff check --isolated --no-cache --select F821,F823 --output-format concise main.py app.py',
  flask:'ruff check --isolated --no-cache --select F821,F823 --output-format concise app',
  bash:'shellcheck --norc --format=gcc --include=SC2076,SC2053,SC2086,SC2154,SC2193 bin/*.sh lib/*.sh',
  sinatra:'rubocop --config /opt/managed/rubocop.yml --cache false --format simple --only Lint/DuplicateHashKey,Lint/UnreachableCode app.rb',
  powershell:"pwsh -NoProfile -NonInteractive -Command 'Import-Module PSScriptAnalyzer -RequiredVersion 1.24.0; Get-ChildItem src/*.ps1 | ForEach-Object { Invoke-ScriptAnalyzer -Path $_.FullName -IncludeRule PSAvoidAssignmentToAutomaticVariable,PSPossibleIncorrectUsageOfAssignmentOperator | ForEach-Object { \"{0}:{1} {2} {3}\" -f $_.ScriptName,$_.Line,$_.RuleName,$_.Message } }'"
};
function rowDifference(expected,actual){
  const a=expected.split('\n'),b=actual.split('\n');
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  const where='Row '+(i+1);
  if(!a[i]||!b[i])return where+(!a[i]?' unexpected: '+b[i]:' missing. Expected '+a[i]);
  try{
    const x=JSON.parse(a[i]),y=JSON.parse(b[i]);
    if(Array.isArray(x)&&Array.isArray(y)){
      if(x.length!==y.length)return where+' expected '+x.length+' columns, got '+y.length;
      for(let j=0;j<x.length;j++)if(JSON.stringify(x[j])!==JSON.stringify(y[j]))
        return where+' column '+(j+1)+' expected '+JSON.stringify(x[j])+' but got '+JSON.stringify(y[j]);
    }
  }catch{}
  return where+' expected '+a[i]+' but got '+b[i];
}
function different(a,b,path='$',depth=0){
  if(a===b)return;
  if(depth<10&&a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
    for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
      const d=different(Object.hasOwn(a,k)?a[k]:undefined,Object.hasOwn(b,k)?b[k]:undefined,path+'.'+k,depth+1);
      if(d)return d;
    }
    return;
  }
  return 'JSON '+path+' expected '+JSON.stringify(a)+' but got '+JSON.stringify(b);
}
function http(stack,r){
  const raw=(r.stdout+'\n'+r.stderr).slice(0,16384);
  const pair=assertion(stack,r);
  const pytest=raw.match(/^E\s+assert (\d{3}) == (\d{3})/m);
  const status=raw.match(/<WrapperTestResponse [^>]*\[(\d{3}) /)?.[1]||pytest?.[1]||pair.actual;
  const want=pytest?.[2]||pair.expected;
  if(/^[1-5]\d\d$/.test(status)&&/^[1-5]\d\d$/.test(want)&&want!==status){
    const reason=({'404':'Check the route path and prefix.','405':'Check the allowed HTTP method.','415':'Check request Content-Type.'})[status];
    return 'HTTP expected '+want+', got '+status+'. '+(reason||(status>=500?'Check the handler exception.':'Check the response status.'));
  }
  if(/application\/json/i.test(raw)&&/text\/(html|plain)/i.test(raw))return 'Check response Content-Type. The assertion compares JSON with text.';
  if(pair.expected&&pair.actual){
    try{return different(JSON.parse(pair.expected),JSON.parse(pair.actual))}catch{}
  }
  return raw.match(/^(?:E\s+|# )?(\w+(?:Error|Exception): .+)$/m)?.[1];
}
async function diagnose(t,project,run,report,execute,signal){
  if(report.ok||report.unavailable||report.setup)return report;
  let detail;
  if(commands[t.id]){
    try{
      const result=await execute({project,command:commands[t.id]},signal);
      // Ignore optional tool startup errors and version banners.
      detail=result.stdout?.split(/\r?\n/).find(s=>/ F82[13] |SC\d{4}|Lint\/(?:DuplicateHashKey|UnreachableCode)|PS(?:AvoidAssignment|PossibleIncorrect)/.test(s));
      if(detail&&t.id==='sinatra')detail='app.rb '+detail;
    }catch{signal?.throwIfAborted()}
  }
  if(!detail&&['flask','sinatra','hono'].includes(t.id))detail=http(t.stack,run);
  if(!detail&&t.stack==='powershell'&&/Expected .* but got|Expected .*collection|Expected .*array/i.test(run.stdout))
    detail='Pester checks pipeline output. Bare expressions and Write-Output add values. Use Write-Verbose for diagnostics.';
  if(!detail&&t.stack==='python')detail=run.stdout.match(/^(?:app\/[\w./]+|main|app)\.py:\d+: .+$/m)?.[0];
  if(!detail)return report;
  return {...report,text:(detail.trim().slice(0,230)+'\n'+report.text).slice(0,report.text.length)};
}
module.exports={commands,rowDifference,http,diagnose};
