'use strict';
const {Project}=require('./project');
const {profile,scaffold}=require('./profiles');
const {draft}=require('./session');
const catalog=require('./catalog');
const skills=require('./skills');
const explore=require('./explore');
const shells=require('./shells');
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
  if(mode==='sandbox')throw Error('Host execution retired. Choose a browser project.');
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
      'Stop after verifying. ';
  }
  add('use_skill','Read a guide: '+skills.names.join(', '),['name'],a=>skills.lookup(a.name,schemas,contract));
  tools.get('use_skill').schema.function.parameters.properties.name.enum=skills.names.slice();
  const notes=reuse?.notes??new Map();
  add('memory_remember','Save a short note for this session',['name','content'],a=>{
    if(a.name.length>64||a.content.length>800||(!notes.has(a.name)&&notes.size>=16))throw Error('Note budget exceeded');
    notes.set(a.name,a.content);return 'Saved note';
  });
  add('memory_load','Read session notes',[],()=>JSON.stringify(Object.fromEntries(notes)));
  const available=()=>[...tools.values()].map(t=>t.schema).filter(({function:{name}})=>
    name!=='apply_diff'&&(name!=='run'||offered.length>0)&&(!Object.hasOwn(shells.engines,name)||offered.includes(name)));
  const schemas=available();
  return {
    project,contract,stack,notes,
    agentBrief:[contract?.guide||p.description,contract?'Required paths: '+contract.required.join(', '):'Flat project.',
      'Edit only. Execution unavailable.'].join(' '),
    runSchema:tools.get('run')?.schema,
    scriptSchemas:[],
    get commandTools(){return offered.slice()},
    get shell(){return shell},
    setShell(value){offered=shells.select(value,stack);shell=value;schemas.splice(0,schemas.length,...available())},
    guidance:guidance(false),teach:!!contract&&process.env.SPUD_TEACH==='1',
    get brief(){return this.instructions()},
    instructions(phase,teach=this.teach){
      const order=phase?phase+' Imports may need a stub. Test edits run automatically. Use run_tests to confirm green, then refactor or start another cycle. ':
        'Update implementation and tests together. ';
      const layout=contract?contract.guide+'. Preserve these paths: '+contract.required.join(', ')+'. '+order:p.description+'. Flat project. ';
      const execution='No execution. Report unverified work.';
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
