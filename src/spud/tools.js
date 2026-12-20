'use strict';
const {Project}=require('./project');
const {profile,scaffold,sandbox}=require('./profiles');
const {draft}=require('./session');
const catalog=require('./catalog');
const skills=require('./skills');
const explore=require('./explore');
const shells=require('./shells');
const {clean}=require('./events');
const expectations=require('./expectations');

function schema(name,description,fields){
  const properties={},required=[];
  for(const key of fields){
    const k=key.replace('?','');
    properties[k]=expectations.properties[k]??{type:['raw','descending'].includes(k)?'boolean':['start','end','context','repeat'].includes(k)?'integer':'string'};
    if(k==='sort')properties[k].enum=['name','bytes','lines'];
    if(!key.endsWith('?'))required.push(k);
  }
  return {type:'function',function:{name,description,parameters:{type:'object',properties,required,additionalProperties:false}}};
}
async function toolbox({mode,stack='python',include=[],starter=false,template,shell=process.env.SPUD_SHELL||'auto'},project,reuse){
  if(template==='session'){
    if(include.length||starter)throw Error('Session Projects have no files');
    return {...draft,chat:true,stack:'session',project:new Project()};
  }
  const contract=reuse?.contract??(template?catalog.contractFor(template):null);
  if(contract&&!reuse){
    if(mode==='draft'||starter||include.length||project)throw Error('Choose a template in a new workspace');
    stack=contract.stack;
    project=catalog.scaffold(template);
  }
  project??=reuse?.project??new Project();
  if(mode==='draft'){
    if(include.length||starter)throw Error('Draft does not read files');
    return draft;
  }
  if(!['workspace','sandbox'].includes(mode))throw Error('Unknown mode');
  const p=profile(stack);
  if(starter)scaffold(project,p);
  for(const file of include)project.include(file);
  const worker=mode==='sandbox'?await sandbox(p):null;
  let offered=shells.select(shell,stack);
  const tools=new Map();
  function add(name,description,fields,fn){tools.set(name,{schema:schema(name,description,fields),fn})}
  add('list_files','List project paths, bytes and line counts',['sort?','descending?'],a=>explore.list(project,a));
  add('read_file','Numbered lines, inclusive start/end from 1. Use raw=true for exact patch text without numbers.',['path','start?','end?','raw?'],a=>explore.read(project,a));
  add('write_file','Create or replace a complete text file',['path','content'],a=>changed(project.write(a.path,a.content)));
  add('patch','Replace one exact unique match',['path','old_str','new_str'],a=>changed(project.patch(a.path,a.old_str,a.new_str)));
  add('apply_diff','Edit one file with unified @@ -start,count +start,count @@ hunks and exact context',['path','diff'],
    a=>changed(project.write(a.path,require('./edits').applyDiff(project.read(a.path),a.diff))));
  function changed(value){return {ok:true,changed:value,text:value?'Saved':'Unchanged'}}
  add('search','Literal matches with path and line. context 0–3 adjacent lines, default 1.',['query','context?'],a=>explore.search(project,a));
  const skill=contract?skills.guide(contract.id):'';
  function guidance(testFirst){
    if(!contract)return '';
    const order=testFirst?'':'Write a working implementation early. ';
    return ' '+skill+' '+order+'Replace smoke tests with behavior assertions that fail on a broken implementation. '+
      (worker?'Use run_tests directly. ':'')+'Stop after verifying. ';
  }
  add('use_skill','Read a guide: '+skills.names.join(', '),['name'],a=>skills.lookup(a.name,schemas,contract));
  tools.get('use_skill').schema.function.parameters.properties.name.enum=skills.names.slice();
  const notes=reuse?.notes??new Map();
  add('memory_remember','Save a short note for this session',['name','content'],a=>{
    if(a.name.length>64||a.content.length>800||(!notes.has(a.name)&&notes.size>=16))throw Error('Note budget exceeded');
    notes.set(a.name,a.content);return 'Saved note';
  });
  add('memory_load','Read session notes',[],()=>JSON.stringify(Object.fromEntries(notes)));
  let examples;
  if(worker){
    async function run({expect,fixtures,...job},signal){
      const files=project.snapshot();
      if(fixtures){
        const copy=new Project(project.dirs);
        copy.replace(files);
        for(const [file,content] of Object.entries(fixtures)){
          if(Object.hasOwn(files,file))throw Error('Temporary fixtures cannot replace saved files');
          copy.write(file,content);
          files[file]=content;
        }
      }
      const {steps,...input}=job;
      if(steps){
        if(expect||job.argv!==undefined||job.stdin!==undefined)throw Error('Put argv, stdin and expect inside each step');
        input.steps=steps.map(({argv,stdin})=>({argv,stdin}));
      }
      const r=await worker.execute({project:files,...input},signal);
      const discarded=r.discarded;
      const warning=discarded?.length?'\nTemporary changes discarded: '+discarded.map(c=>c.path+' ('+c.action+')').join(', ')+
        (steps?'.':job.path?'. Use steps for state shared between invocations.':'. Save edits with write_file(path, content) or patch.'):'';
      if(steps){
        const results=steps.map((step,i)=>{
          const output=r.steps?.[i]??{error:'Step did not run'};
          const assertion=step.expect&&expectations.evaluate(step.expect,output);
          const ok=assertion?assertion.state==='passed':output.status===0&&!output.error;
          const text=['Step '+(i+1)+' · Exit '+(output.status??'unavailable'),assertion?.text,output.error,
            clean([output.stdout,output.stderr].filter(Boolean).join('\n')).slice(-640)].filter(Boolean).join('\n');
          return {ok,text,exit:output.status,assertion,execution:require('./feedback').evidence(output,step.stdin??'')};
        });
        const ok=results.every(s=>s.ok);
        const state=ok?'passed':results.some(s=>s.assertion?.state==='failed'||(!s.ok&&!s.assertion&&Number.isInteger(s.exit)))?'failed':'inconclusive';
        return {ok,steps:results,discarded,assertion:steps.some(s=>s.expect)?{state}:undefined,
          text:results.map(s=>s.text).join('\n')+warning};
      }
      const assertion=expect&&expectations.evaluate(expect,r);
      const ok=assertion?assertion.state==='passed':r.status===0&&!r.error;
      const text=require('./tap').relative(clean([r.stdout,r.stderr,r.error].filter(Boolean).join('\n').trim()));
      return {ok,exit:r.status,assertion,discarded,execution:require('./feedback').evidence(r,job.stdin??''),
        text:'Exit '+r.status+'\n'+(assertion?assertion.text+'\n':'')+(text.length>4096?'[Earlier output omitted]\n':'')+text.slice(-4096)+warning};
    }
    add('run','Run a '+stack+' file in Docker',['path','stdin?','argv?','fixtures?','expect?','steps?'],(a,s)=>{
      project.read(a.path);
      return run({path:a.path,stdin:a.stdin,argv:a.argv,fixtures:a.fixtures,expect:a.expect,steps:a.steps},s);
    });
    for(const [name,title] of Object.entries(shells.engines)){
      add(name,'Run raw '+title+' source in command. No interpreter wrapper. Newlines OK. Fresh Linux snapshot. Optional stdin.',['command','stdin?',...(name==='bash'?['expect?']:[])],async(a,s)=>{
        const route=shells.redirect(name,a.command,stack);
        if(route&&a.expect)return {ok:false,issue:'preflight',text:'Expectations require a direct command. '+(route.error||'Use the named tool separately.')};
        if(route?.error)return {ok:false,issue:'preflight',text:route.error};
        if(route?.tool){
          if(route.tool==='run_gate'&&!contract&&route.args.gate==='tests'){route.tool='run_tests';route.args={}}
          if(!tools.has(route.tool))return {ok:false,issue:'preflight',text:route.tool+' is unavailable. Use run_tests.'};
          const r=await tools.get(route.tool).fn(route.args,s);
          return {...(typeof r==='string'?{ok:true}:r),routed:route.tool,text:'Called '+route.tool+' directly.\n'+(typeof r==='string'?r:r.text)};
        }
        const r=await run({shell:name,command:route?.command??a.command,stdin:a.stdin,expect:a.expect},s);
        if(!a.expect&&require('./command-advice').noMatch(name,a.command,r))
          return {...r,ok:true,issue:'no_match',text:'Exit 1 · No matches. Try a different literal or path.'};
        return route?{...r,routed:'node --test',text:'Used node --test.\n'+r.text}:r;
      });
    }
    add('run_gate',contract?'Check layout, syntax, tests or stability (repeat 2–5).':'Check test stability (repeat 2–5).',['gate','repeat?'],async(a,signal)=>{
      const files=project.snapshot();
      if(a.gate==='stability'){
        const repeat=a.repeat??3;
        if(!Number.isInteger(repeat)||repeat<2||repeat>5)throw Error('Choose repeat from 2 to 5');
        return require('./stability').stability(async()=>{
          let transcript;
          const execute=async job=>{
            const output=await worker.execute(job,signal);
            transcript=[output.stdout,output.stderr].join('\n');
            return output;
          };
          if(contract){
            const result=await contract.check(files,execute,signal,'tests');
            return {...result,transcript};
          }
          if(!p.command){
            const r=await execute({project:files,path:p.entry,stdin:project.read(p.test)});
            return {ok:r.status===0&&r.stdout.trim()===p.expected,unavailable:!!r.error,transcript};
          }
          const output=await execute({project:files,command:p.command});
          return {...require('./workflow').testReport(stack,output),transcript};
        },repeat,signal);
      }
      if(!tools.get('run_gate').schema.function.parameters.properties.gate.enum.includes(a.gate))
        throw Error('Choose one gate per call, e.g. {"gate":"stability","repeat":3}');
      if(a.repeat!==undefined)throw Error('repeat applies only to stability');
      if(a.gate==='examples'&&examples){
        const r=await examples(files,worker.execute,signal);
        return {...r,gate:'examples',text:'Public examples · '+r.text};
      }
      if(!contract||!['layout','syntax','tests'].includes(a.gate))throw Error(tools.get('run_gate').schema.function.description);
      return contract.check(files,worker.execute,signal,a.gate);
    });
    tools.get('run_gate').schema.function.parameters.properties.gate.enum=contract?['layout','syntax','tests','stability']:['stability'];
    add('run_tests','Run profile tests in Docker',[],async(_,s)=>{
      if(contract)return contract.check(project.snapshot(),worker.execute,s);
      if(p.command)return run({command:p.command},s);
      const r=await run({path:p.entry,stdin:project.read(p.test)},s);
      if(r.ok&&r.text.trim()!=='Exit 0\n'+p.expected) return {ok:false,text:'Expected '+p.expected+'\n'+r.text};
      return r;
    });
  }
  const available=()=>[...tools.values()].map(t=>t.schema).filter(({function:{name}})=>
    name!=='apply_diff'&&(name!=='run'||offered.length>0)&&(!Object.hasOwn(shells.engines,name)||offered.includes(name)));
  const schemas=available();
  return {
    project,worker,contract,stack,notes,image:worker?.id,
    agentBrief:[contract?.guide||p.description,contract?'Required paths: '+contract.required.join(', '):'Flat project.',
      worker?'Execution uses an offline Docker sandbox.':'Edit only. Execution unavailable.'].join(' '),
    runSchema:tools.get('run')?.schema,
    scriptSchemas:worker?Object.keys(shells.engines).map(n=>tools.get(n).schema):[],
    scriptBrief:'Each interpreter call starts in a fresh offline Docker copy. Use file tools for persistent edits.',
    setExamples(probe){
      if(!worker||typeof probe!=='function')throw Error('Public example probe unavailable');
      examples=probe;
      const gates=tools.get('run_gate').schema.function.parameters.properties.gate.enum;
      if(gates.includes('examples'))return;
      gates.push('examples');
      tools.get('run_gate').schema.function.description+=' Use examples to check behavior independently of authored tests.';
    },
    get commandTools(){return offered.slice()},
    get shell(){return shell},
    setShell(value){offered=shells.select(value,stack);shell=value;schemas.splice(0,schemas.length,...available())},
    guidance:guidance(false),teach:!!contract&&process.env.SPUD_TEACH==='1',
    get brief(){return this.instructions()},
    instructions(phase,teach=this.teach){
      const order=phase?phase+' Imports may need a stub. Test edits run automatically. Use run_tests to confirm green, then refactor or start another cycle. ':
        'Update implementation and tests together. ';
      const layout=contract?contract.guide+'. Preserve these paths: '+contract.required.join(', ')+'. '+order+
        (worker?'run_tests checks the full project. run_gate can isolate a failure. ':''):p.description+'. Flat project. ';
      const execution=worker?'Test before claiming success. '+shells.brief(offered):
        'No execution. Report unverified work.';
      return (teach?guidance(phase):'')+layout+'Files: '+(project.names.join(', ')||'empty')+'. Save via write_file(path, content) or patch. '+execution;
    },
    schemas,
    alternate:tools.get('apply_diff').schema,
    async execute(name,args,signal,strategy){
      const tool=tools.get(name);
      const command=Object.hasOwn(shells.engines,name);
      const allowCommand=strategy==='agent-scripts'||strategy!=='agent'&&offered.includes(name);
      const allowRun=strategy==='agent'||strategy==='agent-scripts'||offered.length>0;
      if(!tool||command&&!allowCommand||name==='run'&&!allowRun)throw Error('Tool unavailable in '+mode);
      for(const field of tool.schema.function.parameters.required)if(typeof args[field]!=='string')throw Error('Missing string '+field);
      for(const [field,value] of Object.entries(args)){
        const properties=tool.schema.function.parameters.properties;
        const kind=Object.hasOwn(properties,field)?properties[field].type:undefined;
        if(kind==='object'||kind==='array'){expectations.validate(field,value);continue}
        if(!kind)throw Error('Unknown argument '+field);
        if(typeof value!=='string'&&!(kind==='integer'&&Number.isSafeInteger(value))&&!(kind==='boolean'&&typeof value==='boolean'))throw Error('Unexpected type for '+field);
      }
      const result=await tool.fn(args,signal);
      return typeof result==='string'?{ok:true,text:result}:result;
    }
  };
}
module.exports={toolbox,schema};
