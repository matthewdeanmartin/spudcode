'use strict';
// Observational only. Never execute, rewrite or grade a recorded command.
// Match visible launch positions, not arbitrary text inside Python/JS source.
function family(command){
  if(!command)return 'Unknown';
  // A version check often precedes installation in the same shell.
  if(/(?:^|[;&|]\s*|\n)\s*(?:npm|npx)\b/.test(command))return 'Package tools';
  const launch=/(?:^|[;&|]\s*|\n)\s*(?:\/[\w./-]+\/)?(python3?|node|pwsh|powershell|pytest|npm|npx|pip3?|apt-get|apt|pnpm|sudo)(?=\s|$)([^\n;&|]*)/i.exec(command);
  if(!launch)return 'Other shell';
  const [,binary,args]=launch;
  switch(binary.toLowerCase()){
    case 'python':case 'python3':
      if(/^\s+-c\b/.test(args))return 'Python -c';
      if(/^\s+(?:-m\s+)?pytest\b/.test(args))return 'pytest';
      return 'Python other';
    case 'node':return /^\s+(?:-e\b|--eval\b)/.test(args)?'Node -e':'Node other';
    case 'pytest':return 'pytest';
    case 'pwsh':case 'powershell':return 'PowerShell';
    default:return 'Package tools';
  }
}
function diagnosis(e){
  const t=typeof e.text==='string'?e.text:'';
  if(e.ok){
    if(/(?:^|\n)(?:not ok \d|Traceback \(most recent call last\)|bash: (?:-c: )?line \d+: .+command not found|exit:\s*[1-9]\d*\s*$|[^\n]+::\w+\s+FAILED\b)|\b(?:ReferenceError|TypeError|SyntaxError): /im.test(t))return 'Zero with error signal';
    return '';
  }
  if(/\bETIMEDOUT\b/.test(t))return 'Timeout';
  if(/\bENOBUFS\b/.test(t))return 'Output limit';
  if(/bash: (?:-c: )?line \d+: python: command not found/.test(t))return 'Missing python alias';
  if(/bash: (?:-c: )?line \d+: (?:run_tests|run_gate|node:test): command not found|EUNSUPPORTEDPROTOCOL.*node:/s.test(t))return 'Tool or import used as command';
  if(/bash: (?:-c: )?line \d+: cd:/.test(t))return 'Failed cd';
  if(/bash: (?:-c: )?line \d+: .*command not found/.test(t))return 'Other missing command';
  if(/bash: (?:-c: )?line \d+: (?:syntax error|unexpected EOF)/.test(t))return 'Bash syntax';
  if(/(?:No such file or directory|file or directory not found|cannot stat|can.t open file)/i.test(t))return 'Missing file or path';
  if(/Read-only file system|permission denied|EACCES|EROFS/i.test(t))return 'Permissions';
  if(/(?:\bFAILED\b|^not ok |Traceback \(most recent call last\)|\w+Error: |Cannot find module|ERR_[A-Z_]+|AssertionError)/m.test(t))return 'Program or test diagnostic';
  return 'Other failure';
}
function report(run){
  const calls=[];
  const batches=run.events.filter(e=>e.kind==='turn_summary'&&Number.isInteger(e.requested));
  const skipped=run.events.filter(e=>e.kind==='skipped').length;
  let request;
  for(const [index,e] of run.events.entries()){
    if(e.kind==='request')request=e;
    if(e.kind!=='tool')continue;
    const item={tool:e.name,ok:e.ok===true,seq:e.seq??index+1};
    if(e.issue==='no_match')item.family='Search · no matches';
    else if(e.routed)item.family='Routed to tool';
    else if(e.issue==='preflight')item.issue='Stopped before launch';
    else if(['python_c','node_e','powershell'].includes(e.name)){
      item.family={python_c:'Python -c',node_e:'Node -e',powershell:'PowerShell'}[e.name];
      item.issue=diagnosis(e);
    }else if(e.name==='bash'){
      const exact=request?.id===e.id&&request?.name===e.name?request.args?.command:null;
      const command=typeof exact==='string'?exact:String(e.target||'');
      item.family=family(command);
      item.clipped=typeof exact!=='string'&&command.length>=180;
      item.issue=diagnosis(e);
    }
    if(!item.ok&&run.mode==='shell'&&e.exit===0)item.issue='Sample mismatch';
    if(e.assertion){
      item.expectation=e.assertion.state;
      item.issue=e.ok?'':e.assertion.state==='inconclusive'?'Expectation inconclusive':'Expectation failed';
    }
    if(!item.ok&&!item.issue){
      const text=e.text||'';
      if(e.issue==='blocked'||/^TDD /.test(text))item.issue='Workflow hold';
      else if(/old_str not found|Stale context|old_str matches/.test(text))item.issue='Edit context';
      else if(/Note budget exceeded/.test(text))item.issue='Note budget';
      else if(e.issue==='arguments'||/Missing string|Expected @@|Hunk length/.test(text))item.issue='Argument format';
      else item.issue='Other failure';
    }
    calls.push(item);
    request=null;
  }
  const sum=k=>batches.reduce((n,e)=>n+(e[k]||0),0);
  const activity=batches.length?{requested:sum('requested'),dispatched:sum('dispatched'),skipped:sum('skipped'),
    reused:sum('reused'),distinct:sum('distinct'),rejected:sum('rejected'),largest:Math.max(...batches.map(e=>e.requested))}:
    skipped?{skipped,requested:calls.length+skipped,largest:run.events.reduce((n,e)=>Math.max(n,e.batch||0),0)}:undefined;
  return {id:run.id,app:run.app,model:run.model,score:run.score,calls,activity};
}
module.exports={family,diagnosis,report};
