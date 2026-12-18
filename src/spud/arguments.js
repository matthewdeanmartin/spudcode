'use strict';
// Only normalize data. The caller still enforces the offered schema, stage and project.
const aliases={
  path:['file','filename','file_name','file_path','filepath'],
  content:['text','contents','file_content','code'],
  old_str:['old','old_string','search','find','before'],
  new_str:['new','new_string','replace','replacement','after'],
  diff:['patch','unified_diff'],query:['pattern','text'],command:['cmd','code','script'],
  stdin:['input'],gate:['check'],name:['skill','skill_name']
};
const key=s=>s.replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase();
function uniquePatch(files,needle){
  if(typeof needle!=='string'||!needle.trim())return;
  const hits=Object.keys(files).filter(n=>files[n].includes(needle));
  if(hits.length===1&&files[hits[0]].indexOf(needle)===files[hits[0]].lastIndexOf(needle))return hits[0];
}
// A headerless, single contiguous hunk is safe only with unique whole-line context.
function header(source,diff){
  const lines=diff.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
  if(lines[0]==='@@')lines.shift();
  if(!lines.length||lines.some(s=>!/^[-+ ]/.test(s)||/^(---|\+\+\+) /.test(s)))return;
  const old=lines.filter(s=>s[0]!=='+').map(s=>s.slice(1)),next=lines.filter(s=>s[0]!=='-');
  if(!old.join('').trim()||!next.length)return;
  const text='\n'+source.replace(/\r\n/g,'\n').replace(/\n$/,'')+'\n',anchor='\n'+old.join('\n')+'\n';
  const offset=text.indexOf(anchor);
  if(offset<0||offset!==text.lastIndexOf(anchor))return;
  const line=text.slice(0,offset).split('\n').length;
  return '@@ -'+line+','+old.length+' +'+line+','+next.length+' @@\n'+lines.join('\n');
}
// JSON.parse silently chooses the last duplicate key. Track each object separately.
function objectJSON(text){
  const value=JSON.parse(text);
  if(value&&typeof value==='object'){
    const stack=[];
    for(const match of text.matchAll(/"(?:[^"\\]|\\.)*"(?:\s*(?=:))?|[{}]/g)){
      if(match[0]==='{'){stack.push(new Set());continue}
      if(match[0]==='}'){stack.pop();continue}
      if(text[match.index+match[0].length]!==':')continue;
      const keys=stack.at(-1);
      const k=JSON.parse(match[0]);
      if(keys.has(k))throw Error('Duplicate tool field');
      keys.add(k);
    }
  }
  return value;
}
function parse(raw,loose,notes){
  let a=raw;
  if(typeof a==='string'){
    try{a=objectJSON(a)}catch{
      if(!loose||!/,\s*}$/.test(a))throw Error('Invalid JSON. Send a complete object with quoted fields.');
      a=objectJSON(a.replace(/,\s*}$/, '}'));notes.push('removed trailing comma');
    }
  }
  if(loose&&typeof a==='string'&&a.trim().startsWith('{')){
    a=objectJSON(a);notes.push('decoded nested JSON');
  }
  if(loose&&Array.isArray(a)&&a.length===1){a=a[0];notes.push('unwrapped single item')}
  if(!a||Array.isArray(a)||typeof a!=='object')throw Error('Expected object arguments');
  return a;
}
function prepare(raw,tool,tools,loose=true){
  const notes=[],params=tool.parameters;
  let input=parse(raw,loose,notes);
  if(!params)return {args:input,notes};
  const fields=Object.keys(params.properties),args={};
  function invalid(message,field,reason){
    const path=typeof input.path==='string'&&tools.project?.names?.includes(input.path)?input.path:undefined;
    return Object.assign(Error(message),{validation:{field,reason,path}});
  }
  if(loose&&Object.keys(input).length===1){
    const wrapper=Object.keys(input)[0];
    if(['arguments','parameters','args'].includes(wrapper)){
      input=parse(input[wrapper],false,notes);notes.push('unwrapped '+wrapper);
    }
  }
  for(const [name,value] of Object.entries(input)){
    const field=fields.includes(name)?name:loose&&fields.find(k=>k===key(name)||aliases[k]?.includes(key(name)));
    if(!field)throw invalid('Unknown argument. Use '+(fields.join(', ')||'{}'),'arguments','unknown');
    if(Object.hasOwn(args,field))throw invalid('Conflicting values for '+field+'. Send one field.',field,'conflict');
    const kind=params.properties[field].type;
    if(kind==='object'||kind==='array'){
      try{require('./expectations').validate(field,value)}
      catch(e){throw invalid(e.message,field,'type')}
      args[field]=value;
      continue;
    }
    if(kind==='integer'||kind==='boolean'){
      const normalized=loose&&typeof value==='string'&&
        (kind==='integer'? /^\d+$/.test(value):/^(true|false)$/.test(value));
      if(normalized)notes.push('converted '+field+' to '+kind);
      const v=normalized?(kind==='integer'?Number(value):value==='true'):value;
      if(kind==='integer'?!Number.isSafeInteger(v):typeof v!=='boolean')throw invalid('Expected '+kind+' for '+field,field,'type');
      args[field]=v;
      continue;
    }
    if(typeof value!=='string')throw invalid('Expected text for '+field,field,'type');
    if(field!==name)notes.push(name+' → '+field);
    args[field]=value;
  }
  if(loose){
    if(args.path){
      const path=args.path.replaceAll('\\','/').replace(/^\/tmp\/project\/(?=[^/])/,'').replace(/^(?:\.\/)+/,'');
      if(path!==args.path){notes.push('project path separators');args.path=path}
    }
    if(tool.name==='run_gate'&&args.gate){
      const gate=args.gate.trim().toLowerCase();
      const resolved=['examples','stability'].includes(gate)?gate:args.gate===tools.contract?.test?'tests':
        ['tests','test','pytest','node:test'].includes(gate)?'tests':['layout','syntax'].includes(gate)?gate:null;
      if(resolved&&resolved!==args.gate){notes.push('gate → '+resolved);args.gate=resolved}
    }
    if(tool.name==='patch'&&tools.project){
      if(args.path===undefined){
        const path=uniquePatch(tools.project.snapshot(),args.old_str);
        if(path){args.path=path;notes.push('unique project match → '+path)}
      }
      if(args.path&&args.old_str&&args.new_str!=null){
        const source=tools.project.snapshot()[args.path];
        if(typeof source==='string'&&!source.includes(args.old_str)){
          const nl=source.includes('\r\n')?'\r\n':'\n';
          const old=args.old_str.replace(/\r?\n/g,nl);
          if(source.includes(old)){
            args.old_str=old;args.new_str=args.new_str.replace(/\r?\n/g,nl);
            notes.push('matched file line endings');
          }
        }
      }
    }
    if(tool.name==='apply_diff'&&args.path&&args.diff&&tools.project){
      const source=tools.project.snapshot()[args.path];
      const fixed=typeof source==='string'&&header(source,args.diff);
      if(fixed){args.diff=fixed;notes.push('reconstructed unique hunk header')}
    }
  }
  if(tool.name==='patch'&&args.old_str===undefined&&args.new_str!==undefined)
    throw Error('Missing string old_str. Read the file and include an exact anchor. For complete replacement use write_file with path and content.');
  for(const k of params.required||[])if(args[k]===undefined)throw invalid('Missing string '+k+'. Use '+fields.join(', '),k,'missing');
  const choices=params.properties.gate?.enum;
  if(choices&&!choices.includes(args.gate))
    throw invalid('Choose one gate per call ('+choices.join(', ')+'). Example: {"gate":"stability","repeat":3}','gate','invalid');
  return {args,notes};
}
// A shell benchmark can receive [submit(command='...')] instead of a native
// call. Read exactly one literal, preserving inner shell escapes such as \n.
function literalCommand(body,engine){
  const head=/^\[\s*(\w+)\s*\(\s*command\s*=\s*(['"])/.exec(body);
  if(!head||![engine,'submit'].includes(head[1]))return;
  const quote=head[2];
  let command='';
  for(let i=head[0].length;i<body.length;i++){
    if(body[i]===quote){
      if(!/^\s*\)\s*\]$/.test(body.slice(i+1))||!command.trim())return;
      return [{function:head[1],command}];
    }
    if(body[i]==='\\'&&[quote,'\\'].includes(body[i+1]))i++;
    command+=body[i];
  }
}
// Require a complete envelope. Accept mislabeled fences only for tasks
// requiring a saved deliverable. Normal dispatch still enforces tool limits.
function projectCalls(content,schemas,{expected=false,engine}={}){
  const match=typeof content==='string'&&/^```(tool_code|json|python)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(content.trim());
  if(!match||(!expected&&match[1]?.toLowerCase()!=='tool_code'))return;
  const body=match[2].trim();
  if(body.includes('```'))return;
  try{
    const literal=expected&&engine&&literalCommand(body,engine);
    const items=literal||objectJSON(body);
    if(!Array.isArray(items)||!items.length)return;
    const calls=[];
    for(const item of items){
      const {function:name,...fields}=item;
      if(typeof name!=='string')return;
      const allowed=engine&&expected?[engine,'submit','read_file','list_files']:
        ['write_file','patch','run_tests','run_gate','read_file','list_files','read_project_spec'];
      if(!allowed.includes(name))return;
      const schema=schemas.find(s=>s.function.name===name)?.function;
      if(!schema?.parameters)return;
      const args=Object.hasOwn(fields,'parameters')&&Object.keys(fields).length===1?fields.parameters:fields;
      if(!args||typeof args!=='object'||Array.isArray(args))return;
      prepare(args,schema,{},false);
      calls.push({id:'call_project_'+Date.now()+'_'+calls.length,type:'function',
        function:{name,arguments:JSON.stringify(args)}});
    }
    return calls;
  }catch{return}
}
module.exports={prepare,projectCalls};
