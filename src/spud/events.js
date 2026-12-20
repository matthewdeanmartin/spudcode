'use strict';
const {randomUUID} = require('node:crypto');
const {stripVTControlCharacters}=require('node:util');
const clean = text => stripVTControlCharacters(String(text??'').replace(/\x1b(?!\[)/g,'')).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'');
function journal(sink) {
  const session=randomUUID();
  let seq=0;
  return (kind,detail={})=>{
    const event={session,seq:++seq,kind,at:Date.now()};
    for(const [k,v] of Object.entries(detail)) event[k]=typeof v==='string'?clean(v):v;
    sink(event);
  };
}
function render(e) {
  switch(e.kind) {
    case 'answer':return e.text;
    case 'tool':return (e.ok?'✓ ':'✗ ')+e.name+' '+e.target+' · '+e.ms+'ms\n'+e.text;
    case 'request':return '› '+e.name+' '+e.target+(e.batch>1?' · '+e.position+'/'+e.batch+' from reply '+e.turn:'')+
      (e.args!==undefined?'\n'+clean(JSON.stringify(e.args,null,2)):'');
    case 'change':return clean(e.diff);
    case 'edit':case 'restore':return clean([e.text,e.diff].filter(Boolean).join('\n'));
    case 'check':return (e.ok?'Passed':'Failed')+' · '+(e.gate||'checks')+' · '+e.text;
    case 'model':return 'Model · '+e.id;
    case 'usage':return 'Model · '+(Number.isFinite(e.ms)?(e.ms/1000).toFixed(2)+' s · ':'')+(e.input??'?')+' in / '+(e.output??'?')+' out'+(Number.isFinite(e.reasoning)?' · '+e.reasoning+' reasoning':'')+
      (Number.isFinite(e.output)&&e.ms>0?' · '+(1000*e.output/e.ms).toFixed(1)+' tokens/s':'');
    case 'stop':return 'Stopped · '+e.reason+(!e.granite?'':e.granite.missing?' · Granite estimate unavailable':
      ' · Granite estimate '+(e.granite.ms/60000).toFixed(2)+' min at '+e.granite.rate.toFixed(2)+' effective tokens/s');
    default:return e.text||'';
  }
}
function lengthCause(tokens,reasoning,limit){
  if(Number.isFinite(tokens)&&Number.isFinite(reasoning)){
    if(reasoning>tokens||reasoning<0)return 'inconsistent counters';
    if(tokens>0&&reasoning>=tokens*0.9)return 'reasoning dominated';
  }
  return limit&&tokens>=limit?'response limit':'length (limit unknown)';
}
module.exports={clean,journal,render,lengthCause};
