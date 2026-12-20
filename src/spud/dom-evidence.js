'use strict';
// Collect literal ID lookups only. No execution of app source on the host.
function references(source){
  const refs=[];
  try{
    const tree=require('acorn').parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true});
    const stack=[tree];
    while(stack.length&&refs.length<64){
      const n=stack.pop();
      if(n.type==='CallExpression'&&n.callee.object?.name==='document'){
        const fn=n.callee.property?.name,v=n.arguments[0]?.value;
        if(typeof v==='string'&&(fn==='getElementById'||fn==='querySelector'&&/^#[\w-]+$/.test(v))){
          refs.push({id:fn==='querySelector'?v.slice(1):v,line:n.loc.start.line});
        }
      }
      for(const v of Object.values(n))if(v&&typeof v==='object'&&(v.type||Array.isArray(v)))stack.push(v);
    }
  }catch{}
  return refs.reverse();
}
// Serialized into the same sandbox as the app. No expected values are supplied.
function inspect({id,refs=[]}){
  const ids=new Map();
  for(const el of document.querySelectorAll('[id]'))ids.set(el.id,(ids.get(el.id)||0)+1);
  const ref=refs.find(r=>r.id===id);
  const at=ref?'app.js:'+ref.line+' ':'';
  if(id){
    const el=document.getElementById(id);
    if(!el)return at+'Missing #'+id;
    if(ids.get(id)>1)return at+'Duplicate #'+id;
    if(el.matches(':disabled'))return '#'+id+' is disabled';
    const box=el.getBoundingClientRect(),style=getComputedStyle(el);
    if(!box.width||!box.height||style.visibility==='hidden')return '#'+id+' has no visible box';
    if(style.pointerEvents==='none')return '#'+id+' has pointer-events:none';
    const top=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
    if(top&&!el.contains(top))return '#'+id+' center covered by '+(top.id?'#'+top.id:top.localName);
  }
  const miss=refs.find(r=>ids.get(r.id)!==1);
  if(miss)return 'app.js:'+miss.line+' #'+miss.id+' matches '+(ids.get(miss.id)||0)+' elements now';
}
module.exports={references,inspect};
