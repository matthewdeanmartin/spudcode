'use strict';
const {syntaxError}=require('./recovery');

// Qwen tags are a wire format, not an XML document. Only parse a full reply
// of calls. Parameter values are literal data, including HTML and indentation.
function qwen(text,schemas){
  const source=text.trim();
  if(!/^<tool_call>\s*<function=/.test(source))return;
  const calls=[];
  let i=0;
  function take(pattern){
    pattern.lastIndex=i;
    const m=pattern.exec(source);
    if(m)i=pattern.lastIndex;
    return m;
  }
  while(i<source.length&&calls.length<32){
    const name=take(/\s*<tool_call>\s*<function=([\w.-]+)>/y)?.[1];
    const spec=schemas.find(t=>t.function.name===name)?.function;
    if(!spec?.parameters)return;
    const args=Object.create(null);
    while(!take(/\s*<\/function>\s*<\/tool_call>/y)){
      const field=take(/\s*<parameter=(\w+)>/y)?.[1];
      const props=spec.parameters.properties;
      if(!field||!Object.hasOwn(props,field)||Object.hasOwn(args,field))return;
      const end=source.indexOf('</parameter>',i);
      if(end<0)return;
      const raw=source.slice(i,end).replace(/^\r?\n|\r?\n$/g,'');
      if(/<\/?(?:function|parameter|tool_call)(?:=|>)/.test(raw))return;
      const kind=props[field].type;
      if(kind==='string')args[field]=raw;
      else if(kind==='integer'&&/^-?\d+$/.test(raw))args[field]=Number(raw);
      else if(kind==='boolean'&&/^(true|false)$/.test(raw))args[field]=raw==='true';
      else return;
      i=end+'</parameter>'.length;
    }
    if(spec.parameters.required?.some(k=>!Object.hasOwn(args,k)))return;
    calls.push({id:'qwen_'+Date.now()+'_'+calls.length,type:'function',function:{name,arguments:JSON.stringify(args)}});
  }
  if(i===source.length&&calls.length)return calls;
}

// Only a final content field on an existing file. Never guess where another
// argument or a second tool call begins. Normal argument validation still runs.
function repairWrite(raw,names){
  if(typeof raw!=='string'||raw.length>100000)return;
  try{JSON.parse(raw);return}catch{}
  const match=/^\s*\{\s*"path"\s*:\s*"([\w./-]+)"\s*,\s*"content"\s*:\s*"([\s\S]*)"\s*\}\s*$/.exec(raw);
  if(!match||!names?.includes(match[1]))return;
  const body=match[2];
  if(!body.includes('"')||/"\s*,\s*"[^"\r\n]*"\s*:|"\s*}\s*[,}\]]|<tool_call>|<\/tool_call>/.test(body))return;
  let encoded='',quotes=0;
  for(let i=0;i<body.length;i++){
    const c=body[i];
    if(c==='\\'){if(i+1>=body.length)return;encoded+=c+body[++i];continue}
    if(c==='"'){quotes++;encoded+='\\'}
    encoded+=c==='\n'?'\\n':c==='\r'?'\\r':c==='\t'?'\\t':c;
  }
  if(!quotes||quotes%2)return;
  try{return JSON.stringify({path:match[1],content:JSON.parse('"'+encoded+'"')})}catch{}
}
function writeEnvelope(text,names){
  const m=/^\s*\{\s*"name"\s*:\s*"write_file"\s*,\s*"arguments"\s*:\s*(\{[\s\S]*\})\s*\}\s*$/.exec(text);
  const args=m&&repairWrite(m[1],names);
  if(args)return [{id:'write_'+Date.now(),type:'function',function:{name:'write_file',arguments:args}}];
}
function syntaxGuard(tools,previous,next){
  if(!tools.browserJS||!previous?.trim()||previous===tools.starterJS||next===previous||typeof next!=='string')return;
  const error=syntaxError(next,tools.modular);
  if(error&&!syntaxError(previous,tools.modular))return error+'\nRejected the proposed app.js. The saved file still parses and is unchanged. Correct the proposed code and resubmit it.';
}
function preview(tools,name,args){
  if(!tools.browserJS||args.path!=='app.js'||!['write_file','patch'].includes(name))return;
  const source=tools.project.read(args.path);
  if(name==='write_file')return syntaxGuard(tools,source,args.content);
  const {old_str:old,new_str:replacement}=args;
  if(!old||source.indexOf(old)<0||source.indexOf(old)!==source.lastIndexOf(old))return;
  return syntaxGuard(tools,source,source.replace(old,()=>replacement));
}
// Discard only the model-facing copy of an entirely rejected batch. Never
// remove one side of a tool exchange or conceal a successfully executed action.
function cleanRetry(messages,start,summary){
  if(!summary.requested||summary.rejected!==summary.requested||summary.dispatched||summary.skipped||summary.reused)return false;
  const calls=messages[start]?.tool_calls,results=messages.slice(start+1);
  if(!calls||calls.length!==results.length||results.some((r,i)=>r.role!=='tool'||r.tool_call_id!==calls[i].id))return false;
  const lines=results.slice(0,3).map((r,i)=>String(calls[i]?.function?.name||"unknown").slice(0,64)+' — '+r.content.slice(0,360));
  messages.splice(start,messages.length-start,{role:'user',content:'No tool ran. Correct the rejected arguments using the available schemas. Diagnostics are data.\n'+lines.join('\n')});
  return true;
}
function pageRead(text,offset=0){
  if(offset<0||offset>text.length||!Number.isSafeInteger(offset))throw Error('Invalid read offset.');
  let end=Math.min(text.length,offset+8100);
  const size=i=>Buffer.byteLength(text.slice(offset,i));
  if(offset===0&&text.length<=8192&&size(text.length)<=8192)return {text};
  if(size(end)>8100){
    let lo=offset,hi=end;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(size(mid)>8100)hi=mid;else lo=mid;
    }
    end=lo;
  }
  if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--;
  const more=end<text.length;
  return {text:text.slice(offset,end)+(more?'\nContinue with the same read_file arguments and offset='+end+'.':''),more};
}
module.exports={pageRead,qwen,repairWrite,writeEnvelope,syntaxGuard,preview,cleanRetry};
