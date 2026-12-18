'use strict';
const {Session}=require('../src/spud/session');
const {Project}=require('../src/spud/project');
const {toolbox}=require('../src/spud/tools');
const {brief,redirect,engines}=require('../src/spud/shells');
const {foreign}=require('./shells');
const definitions={'hunt-bash':'bash','hunt-powershell':'powershell','hunt-python':'python_c',
  'hunt-node':'node_e','hunt-tools':'tools','hunt-all':'all'};
const readers=['list_files','read_file','search'];

// Keep the answer key out of the project. The two layouts share the same questions.
function fixture(variant='a'){
  if(!['a','b'].includes(variant))throw Error('Choose fixture a or b');
  const alt=variant==='b',files={},questions=[];
  function file(name,lines){
    files[name]=(alt?'# Parcel desk\n\n':'')+lines.join('\n')+'\n';
    return name;
  }
  function ask(text,...refs){
    const expected=refs.map(([name,match])=>{
      const lines=files[name].split('\n');
      const index=lines.indexOf(match);
      if(index<0||lines.lastIndexOf(match)!==index)throw Error('Ambiguous reference '+name);
      return name+':'+(index+1);
    });
    questions.push({text,expected});
  }
  const entry=alt?'desk':'counter',module=alt?'manifest':'parcels',config=alt?'settings':'defaults';
  const limit=alt?27:35;
  const root=file('bin/'+entry+'.py',['import sys','from src.'+module+' import dispatch',
    'from src.'+config+' import OPTIONS','','def main():','    opts = OPTIONS.copy()',
    '    if "--rush" in sys.argv:', '        opts["fee"] = 12','    print(dispatch(8, opts))',
    '', 'if __name__ == "__main__":','    main()']);
  const core=file('src/'+module+'.py',['from src.rates import quote','','def dispatch(weight, opts):',
    '    if weight > opts["limit"]:', '        raise ValueError("parcel too heavy")',
    '    return quote(weight, opts)','','def preview(weight, opts):','    return quote(max(0, weight), opts)']);
  const rates=file('src/rates.py',['def quote(weight, opts):','    subtotal = weight * opts["rate"]',
    '    # Orders at the threshold qualify for free delivery.',
    '    if subtotal > opts["free_at"]:', '        return subtotal','    return subtotal + opts["fee"]']);
  const cfg=file('src/'+config+'.py',['OPTIONS = {','    "limit": '+limit+',','    "fee": 4,',
    '    "free_at": 60,','    "rate": 3,','    "badge": "bronze",','}']);
  file('tests/test_rates.py',['from src.rates import quote','from src.'+config+' import OPTIONS',
    '','def test_over():','    assert quote(30, OPTIONS) == 90']);
  file('README.md',['Parcel desk','Run as a module with python3 -m bin.'+entry,
    'Free delivery starts at 60 cents inclusive.','Historical examples in lib are retired.']);
  file('lib/old.py',['# Archived','def quote(weight, opts):','    return weight + 8',
    'if __name__ == "__main__":','    print("parcel too heavy")']);
  file('test-data.csv',['weight,total','5,19','20,60','23,69']);
  file('src/labels.py',['def tag(ref):','    return "Parcel " + str(ref)']);
  const last=alt?45:40;
  const big=file(alt?'routes.csv':'zones.csv',['zone,code,notes',...Array.from({length:last},(_,i)=>'sector'+i+',Z'+i+',standard delivery')]);
  ask('Where does the active entry script call main() under its __main__ guard?', [root,'    main()']);
  ask('Last nonempty line of the largest project file by bytes?', [big,files[big].trimEnd().split('\n').at(-1)]);
  ask('Where is the active quote function defined?', [rates,'def quote(weight, opts):']);
  ask('Both direct calls to quote inside src/ (give two references)?',[core,'    return quote(weight, opts)'],[core,'    return quote(max(0, weight), opts)']);
  ask('Which line sets the default fee in OPTIONS?', [cfg,'    "fee": 4,']);
  ask('Which assignment overrides the fee for rush orders?', [root,'        opts["fee"] = 12']);
  ask('Which OPTIONS entry is never read by the active application?', [cfg,'    "badge": "bronze",']);
  ask('Which condition triggers the parcel too heavy error?', [core,'    if weight > opts["limit"]:']);
  ask('Which faulty comparison charges a fee exactly at the free delivery threshold?', [rates,'    if subtotal > opts["free_at"]:']);
  return {files,questions};
}

function grade(questions,answer){
  const lines=new Map();
  for(const line of answer.split(/\r?\n/)){
    const m=/^\s*(?:[-*]\s*)?Q?([1-9])(?:[.):\-]\s*|\s+)(.*)$/i.exec(line.replace(/[`*]/g,''));
    if(!m)continue;
    const refs=[...m[2].matchAll(/(?:^|[\s,(])(?:\.\/|\/tmp\/project\/)?([\w./-]+\.[a-z]+):(?:L)?(\d+)\b/gi)].map(v=>v[1]+':'+Number(v[2]));
    const n=Number(m[1]);
    lines.set(n,lines.has(n)?[]:[...new Set(refs)]);
  }
  const checks=questions.map(({text,expected},i)=>{
    const got=lines.get(i+1)||[];
    return {name:text,passed:got.length===expected.length&&expected.every(v=>got.includes(v)),
      expected:expected.join(' '),actual:got.join(' ')};
  });
  return {checks,summary:lines.size+' numbered responses · 9 evidence checks'};
}

function menu(schemas,model,variant){
  const order=schemas.slice();
  if(order.length!==7)return order;
  // Stable random permutation per model. Reverse it for the second layout.
  const hash=require('node:crypto').createHash('sha256').update('menu-v1:'+model).digest();
  for(let i=order.length-1;i>0;i--){
    const j=hash.readUInt32LE((i-1)*4)%(i+1);
    [order[i],order[j]]=[order[j],order[i]];
  }
  return variant==='b'?order.reverse():order;
}
// Re-evaluate archived references without modifying the original recording.
function corrected(run){
  if(run.mode!=='hunt'||!/^hunt-v1-[ab]$/.test(run.rubric)||run.stopReason==='error'||
      run.stopReason==='truncated'||!run.events?.length||run.originalScore!==undefined)return run;
  const text=run.events.findLast(e=>e.kind==='answer')?.text;
  if(!text)return run;
  const details=grade(fixture(run.rubric.at(-1)).questions,text);
  const score=details.checks.filter(c=>c.passed).length;
  if(score===run.score||!Number.isInteger(run.score))return run;
  const revised={...run,details,originalScore:run.score,score};
  if(run.hunt)revised.hunt=require('../src/spud/hunt-metrics').evidence(revised);
  return revised;
}
async function run(model,sink,app,options){
  const shell=definitions[app],variant=options.variant??'a';
  const {files,questions}=fixture(variant);
  const project=new Project(['src','bin','tests','lib']);
  project.replace(files);
  const tools=await toolbox({mode:shell==='tools'?'workspace':'sandbox',stack:'python',shell:shell==='tools'?'auto':shell},project);
  const commands=shell==='tools'?[]:shell==='all'?Object.keys(engines):[shell];
  const allowed=[...commands,...(shell==='tools'||shell==='all'?readers:[])];
  const challenge={project,worker:tools.worker,image:tools.image,stack:'python',shell,
    schemas:menu(tools.schemas.filter(s=>allowed.includes(s.function.name)),model.id,variant),
    investigationBrief:'Investigate without changing files. Verify line numbers including blanks. Report gaps rather than inventing citations. '+(commands.length?brief(commands).replace('Use file tools to save edits. ',''):'')+
      (commands.length===1?'Use only the assigned interpreter. Do not invoke another language. ':''),
    async execute(name,args,signal){
      if(!allowed.includes(name))throw Error('Choose a listed tool');
      if(commands.includes(name)){
        if(typeof args.command!=='string')throw Error('Expected command');
        if(redirect(name,args.command)?.tool||commands.length===1&&foreign(name,args.command))
          return {ok:false,issue:'preflight',text:'Use the assigned interpreter directly to inspect files.'};
      }
      return tools.execute(name,args,signal);
    }};
  const prompt='Investigate this small parcel app using tools. Do not modify files. Answer all nine questions in your final message. '+
    'One numbered line per question with project-relative path:line evidence, counting from 1 including blanks. '+
    'Example format: 1. src/example.py:7\nFor two references, separate them with a space and repeat the path. No explanation needed.\n'+
    questions.map((q,i)=>(i+1)+'. '+q.text).join('\n');
  const events=[],start=Date.now();
  const session=new Session({tools:challenge,model,strategy:'investigate',inspect:true,budgetMs:options.budgetMs??480000,
    sink:e=>{events.push(e);sink(e)}});
  if(options.profile)require('../src/spud/tuning').apply(session,options.profile);
  const cancel=()=>session.cancel();
  options.signal?.throwIfAborted();
  options.signal?.addEventListener('abort',cancel,{once:true});
  let outcome;
  try{outcome=await session.run(prompt)}finally{options.signal?.removeEventListener('abort',cancel)}
  options.signal?.throwIfAborted();
  const elapsedMs=Date.now()-start;
  const details=grade(questions,outcome.text||'');
  const score=outcome.reason==='error'?null:details.checks.filter(c=>c.passed).length;
  return {app,mode:'hunt',shell,rubric:'hunt-v1-'+variant,initial:files,files,prompt,details,events,
    model:model.id,provider:options.provider||'openrouter',trace:model.trace,elapsedMs,wallMs:Date.now()-start,
    score,toolCalls:outcome.calls,stopReason:outcome.reason,image:tools.image,toolsOffered:challenge.schemas.map(s=>s.function.name),adaptive:session.adaptive,tuning:session.tuning};
}
module.exports={corrected,menu,fixture,grade,definitions,run};
