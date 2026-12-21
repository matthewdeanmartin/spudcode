'use strict';
// Serialized into the sandbox. Observe only this fresh document. The caller
// supplies no test cases, expected values, credentials or parent handles.
async function probe(actions,inspectTarget){
  const lines=[];
  const brief=s=>String(s).slice(0,100);
  function describe(el){
    const state={tag:el.localName};
    if(el.id==='result'){
      const style=getComputedStyle(el);
      state.font=style.fontSize;
      state.items=el.querySelectorAll('li').length;
      state.rows=el.querySelectorAll('tr').length;
      if(el.className)state.class=brief(el.className);
    }
    if('value' in el&&el.type!=='password'&&el.type!=='file')state.value=brief(el.value);
    if(el.type==='checkbox'||el.type==='radio')state.checked=el.checked;
    if(el.disabled)state.disabled=true;
    if(el.localName==='select')state.options=Array.from(el.options).slice(0,10).map(o=>brief(o.value));
    else if(el.innerText)state.text=brief(el.innerText);
    return JSON.stringify(state).slice(0,240);
  }
  let step=0;
  for(const action of actions){
    step++;
    try{
      if(action.startsWith('!download=')){
        const name=action.slice(10);
        if(window.lastDownload!==name)throw Error('Expected download '+brief(name)+' but got '+brief(window.lastDownload||'none'));
        lines.push('Download '+brief(name));continue;
      }
      if(action.startsWith('@')&&action.includes('=')){
        const i=action.indexOf('='),node=document.getElementById(action.slice(1,i));
        if(node?.type!=='file')throw Error('Expected file input');
        const transfer=new DataTransfer();
        transfer.items.add(new File([action.slice(i+1)],'example.csv',{type:'text/csv'}));
        node.files=transfer.files;
        node.dispatchEvent(new Event('change',{bubbles:true}));
        await new Promise(resolve=>setTimeout(resolve,80));
        lines.push('Selected example.csv');continue;
      }
      if(action==='?console'){lines.push(JSON.stringify(window.previewErrors||[]));continue}
      if(action==='?phone'){lines.push('Width '+innerWidth);continue}
      if(action==='?layout'||action==='?tree'){
        const report=[],tree=action==='?tree';
        if(!tree&&document.documentElement.scrollWidth>innerWidth)report.push('Horizontal overflow');
        const controls=document.querySelectorAll('button,a[href],input,textarea,select,[role],[tabindex],[onclick],h1,h2,main,nav');
        for(const n of [...controls].slice(0,80)){
          const box=n.getBoundingClientRect(),id=n.localName+(n.id?'#'+n.id:'');
          if(!box.width||!box.height||getComputedStyle(n).visibility==='hidden')continue;
          if(tree){
            const name=n.getAttribute('aria-label')||n.labels?.[0]?.innerText||n.innerText||n.title||'';
            report.push([id,n.getAttribute('role')||n.type||n.localName,brief(name),'tab='+n.tabIndex].join(' '));
          }else if(!n.disabled&&n.matches('button,a,input,textarea,select,[role=button],[onclick]')){
            if(n.tabIndex<0)report.push(id+' skipped by Tab');
            if(box.right>innerWidth||box.left<0||n.scrollWidth>n.clientWidth+1)report.push(id+' clipped');
            const top=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
            if(top&&!n.contains(top))report.push(id+' covered by '+top.localName+'#'+top.id);
          }
        }
        lines.push(report.join('\n').slice(0,1400)||'No issues detected');continue;
      }
      if(action.startsWith('?style:')){
        const node=document.getElementById(action.slice(7));
        if(!node)throw Error('Missing #'+action.slice(7));
        const style=getComputedStyle(node);
        lines.push(JSON.stringify(Object.fromEntries(['display','visibility','color','backgroundColor','fontSize','width','height','overflow','position','pointerEvents'].map(k=>[k,style[k]]))));continue;
      }
      if(action==='?*'){
        lines.push(Array.from(document.querySelectorAll('[id]')).slice(0,24).map(el=>el.localName+'#'+brief(el.id)).join(' '));
        continue;
      }
      const expect=action.startsWith('!'),inspect=expect||action.startsWith('?'),i=action.indexOf('=');
      const id=action.slice(inspect?1:0,i<0?undefined:i).replace(/^#/,'');
      const el=document.getElementById(id);
      if(!el){
        const ids=Array.from(document.querySelectorAll('[id]')).slice(0,16).map(n=>n.id);
        throw Error('Missing #'+brief(id)+'. Available IDs '+ids.join(', ').slice(0,220));
      }
      if(expect){
        if(i<0||el.type==='password'||el.type==='file')throw Error('Use !id=expected on a public result.');
        const actual=el.type==='checkbox'||el.type==='radio'?String(el.checked):String(el.value??el.innerText).trim();
        if(actual!==action.slice(i+1))throw Error('#'+id+' expected '+brief(action.slice(i+1))+' but got '+brief(actual));
        lines.push('#'+id+' matched '+brief(actual));continue;
      }
      if(!inspect){
        if(el.matches(':disabled'))throw Error('#'+id+' is disabled');
        if(i<0){
          if(!el.matches('button,input[type=button],input[type=submit],input[type=checkbox],input[type=radio]'))throw Error('Click a button or checkbox, or use ?id to inspect');
          if(typeof inspectTarget==='function'&&document.visibilityState==='visible'){
            const cause=inspectTarget({id});
            if(cause&&/covered by|pointer-events/.test(cause))throw Error(cause);
          }
          el.click();
        }else{
          const value=action.slice(i+1);
          if(el.type==='checkbox'){
            if(!['true','false'].includes(value))throw Error('Use true or false');
            if(el.checked!==(value==='true'))el.click();
          }else{
            if(!el.matches('input,textarea,select')||el.type==='file'||el.readOnly)throw Error('Choose an editable field');
            if(el.localName==='select'&&![...el.options].some(o=>o.value===value))throw Error('Unknown option. '+describe(el));
            el.value=value;
            for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}));
          }
        }
      }
      await new Promise(resolve=>setTimeout(resolve,20));
      const result=document.getElementById('result');
      lines.push('#'+id+' '+describe(el)+(result&&result!==el?' → #result '+describe(result):''));
    }catch(e){return {ok:false,text:[...lines,'Step '+step+' · '+String(e.message).slice(0,360)].join('\n').slice(-2000)}}
  }
  return {ok:true,text:lines.join('\n').slice(-2000)};
}
module.exports=probe;
