'use strict';
// Same data task and rubric in each interpreter. Each call runs in a new
// disposable worker. Only the last executed snippet is graded.
const {Session}=require('../src/spud/session');
const {evidence,comparison}=require('../src/spud/feedback');
const {toolbox}=require('../src/spud/tools');
const {engines,brief,redirect}=require('../src/spud/shells');
const definitions={
  'shell-bash':['bash','bash','solution.sh'],
  'shell-powershell':['powershell','powershell','solution.ps1'],
  'shell-python':['python_c','python','solution.py'],
  'shell-node':['node_e','javascript','solution.cjs']
};
const sample='team\tstate\tcents\nblue\tpaid\t8\nred\topen\t7\namber\tpaid\t5\nblue\tpaid\t-2\n';
const output='amber=5\nblue=6';
function spec(engine){
  return 'Use the '+engine+' tool to run a reusable '+engines[engine]+' snippet. Read ledger.tsv in the working directory. '+
    'It is tab-separated UTF-8 with a header (team, state, cents). Ignore blank lines. Teams are lowercase ASCII letters. '+
    'Sum signed integer cents by team for rows whose state is exactly paid. Include zero totals. Omit teams without paid rows. '+
    'Print only team=total, one per line, sorted by team name ascending. Print nothing if no matches. '+
    'Use the assigned language only. '+(engine==='bash'?'Standard Unix tools including awk and sort are allowed. ':'')+
    'No other interpreters or packages. Submit raw code as command. Your last executed command is graded on nine unseen files. '+
    'Check the sample output, revise if needed and finish with a brief reply. Sample input\n'+sample+'Expected output\n'+output;
}
const cases=[
  ['Single payment','sky paid 83','sky=83'],
  ['Combine payments','plum paid 12\nplum paid 32\nplum paid 7','plum=51'],
  ['Only paid','lime unpaid 13\nlime open 9\nrose paid 3\nrose void 5','rose=3'],
  ['Alphabetical order','z paid 21\naa paid 6\na paid 9\nc paid 7','a=9\naa=6\nc=7\nz=21'],
  ['Signed amounts','team paid -120\nteam paid 20\nzen paid -3','team=-100\nzen=-3'],
  ['Include zero','cat paid 99\ndog paid 0\ncat paid -99','cat=0\ndog=0'],
  ['No matching rows','cat void 12\ndog open 6',''],
  ['Blank lines','\ntan paid 12\n\ntan paid 6\n','tan=18'],
  ['Interleaved teams','bee paid 5\nape paid 10\nbee open 7\nape paid -15\nbee paid 12\nant paid 22','ant=22\nape=-5\nbee=17']
];
const normalize=text=>text.replaceAll('\r\n','\n').replace(/\n$/,'');
function foreign(engine,command){
  // An experiment guard against obvious delegation, not a sandbox boundary.
  return engine==='bash'&&/(?:^|[;&|(\n])\s*(?:\/[\w./-]+\/)?(?:python[\d.]*|node|pwsh|powershell|ruby|perl)\b/i.test(command)||
    engine==='powershell'&&/(?:^|[;&|(\n])\s*(?:python[\d.]*|node|bash|sh|ruby|perl)\b/i.test(command)||
    engine==='python_c'&&/\b(?:subprocess|os\.(?:system|popen))\b/.test(command)||
    engine==='node_e'&&/\bchild_process\b/.test(command);
}
async function grade(engine,command,execute,signal){
  const checks=[];
  for(const [name,rows,expected] of cases){
    signal?.throwIfAborted();
    const input='team\tstate\tcents\n'+rows.replaceAll(' ','\t')+'\n';
    const r=await execute({project:{'ledger.tsv':input},command,shell:engine},signal);
    const actual=normalize(r.stdout||'');
    const passed=r.status===0&&!r.error&&actual===expected;
    checks.push({name,passed,input,expected,actual:actual.slice(0,1024),
      error:passed?undefined:(r.error||r.stderr||'Exit '+r.status).slice(-512)});
    if(r.error==='ETIMEDOUT')break;
  }
  return {checks,summary:checks.length===9?'Nine isolated files':'Stopped after a worker timeout. Remaining checks earn no credit.'};
}
async function run(model,sink,app,options){
  const [engine,stack,file]=definitions[app];
  const tools=await toolbox({mode:'sandbox',stack,shell:engine});
  const gradeWorker=tools.worker.execute;
  const initial={'ledger.tsv':sample};
  tools.project.write('ledger.tsv',sample);
  const prompt=spec(engine);
  const allowed=[engine,'read_file','list_files'];
  const schemas=tools.schemas.filter(s=>allowed.includes(s.function.name)).map(s=>{
    if(s.function.name!==engine)return s;
    return require('../src/spud/tools').schema(engine,'Run raw '+engines[engine]+' code against the sample file. Last executed command is submitted.',['command']);
  });
  const challenge={project:tools.project,worker:tools.worker,image:tools.image,stack,shell:engine,schemas,
    missing:'Call '+engine+' with your solution in command before finishing.',
    brief:brief([engine]).replace('Use file tools to save edits. ','')+'The sample is read-only between calls. Each command runs on the original sample.',
    async execute(name,args,signal){
      if(name!==engine)return tools.execute(name,args,signal);
      const command=args.command;
      if(typeof command!=='string')throw Error('Missing command');
      const route=redirect(engine,command);
      if(route||foreign(engine,command))return {ok:false,issue:'preflight',text:'Use raw '+engines[engine]+' for this task. No installs, tool names or other interpreters.'};
      const r=await tools.worker.execute({project:initial,shell:engine,command},signal);
      tools.project.write(file,command);
      const actual=normalize(r.stdout||'');
      const ok=r.status===0&&!r.error&&actual===output;
      const sampleCheck={...comparison('sample',output,actual),file:'ledger.tsv'};
      const diff=process.env.SPUD_OUTPUT_DIFF==='1'&&!r.truncated&&r.status===0&&!r.error?
        require('../src/managed/feedback').difference(output,actual,true)?.diff:undefined;
      const mismatch=diff?'Sample mismatch (- expected, + actual)\n'+diff:r.status===0&&!r.error?'Sample mismatch. Expected '+sampleCheck.expectedLines+' lines, got '+sampleCheck.actualLines+
        '. '+(r.stdout===''?'stdout empty. ':'')+'Expected output:\n'+output+'\nActual output:':'Command failed.';
      const stderrCause=r.stderr?.split('\n').find(s=>/syntax error|unexpected |not found|invalid |error:|exception:/i.test(s))?.slice(0,180);
      return {ok,exit:r.status,stderrCause,execution:evidence(r,''),sample:sampleCheck,text:'Exit '+r.status+' · '+(ok?'Sample matched. Finish now.':mismatch)+
        '\n'+[diff?'':r.stdout,r.stderr,r.error].filter(Boolean).join('\n').slice(-2048)};
    }
  };
  const events=[],start=Date.now();
  const session=new Session({tools:challenge,model,required:file,inspect:true,record:true,budgetMs:options.budgetMs??480000,
    sink:e=>{events.push(e);sink(e)}});
  if(options.profile)require('../src/spud/tuning').apply(session,options.profile);
  const cancel=()=>session.cancel();
  options.signal?.throwIfAborted();
  options.signal?.addEventListener('abort',cancel,{once:true});
  let outcome;
  try{outcome=await session.run(prompt)}finally{options.signal?.removeEventListener('abort',cancel)}
  options.signal?.throwIfAborted();
  const elapsedMs=Date.now()-start;
  const code=tools.project.snapshot()[file];
  const details=code?await grade(engine,code,gradeWorker,options.signal):{summary:'No command executed',checks:[]};
  return {app,mode:'shell',shell:engine,rubric:'shell-v1',initial,files:code?{[file]:code}:{},prompt,details,events,
    model:model.id,provider:options.provider||'openrouter',trace:model.trace,elapsedMs,wallMs:Date.now()-start,
    score:code?details.checks.filter(c=>c.passed).length:null,toolCalls:outcome.calls,stopReason:outcome.reason,
    image:tools.image,toolsOffered:allowed,adaptive:session.adaptive,tuning:session.tuning};
}
module.exports={definitions,run,grade,foreign,spec,sample,output};
