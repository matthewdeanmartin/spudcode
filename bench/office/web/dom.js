'use strict';
const {parse}=require('parse5');
const {isDeepStrictEqual}=require('node:util');
const {templates}=require('../../../ui/applets');

const contract=`Link style.css and app.js from index.html. Use the defer attribute on the script tag.
Keep all CSS in style.css and all JavaScript, including event handlers, in app.js.
Use standard HTML controls. Give each field a visible label linked to it and put visible text on each button.
The page should fit without horizontal scrolling at widths of 375 and 900 pixels.
In style.css give #result at least 4 pixels of padding on every side.
Update the result as the user edits a field unless the task calls for a button. Keep the page open between actions.
Put any list items or table rows inside #result. The tests read its visible text and treat repeated spaces and line breaks as a single space.`;

function delivery(files){
  if(!files['app.js']?.trim()||!files['style.css']?.trim()||!files['index.html']?.trim()||
      files['index.html']===templates.site.starter)return 'Complete all three files.';
  let script=false,css=false,inline=false;
  function walk(n){
    const a=Object.fromEntries((n.attrs||[]).map(x=>[x.name,x.value]));
    if(n.tagName==='script'){
      if(['app.js','./app.js'].includes(a.src)&&('defer' in a||a.type==='module'))script=true;
      else inline=true;
    }
    if(n.tagName==='link'&&a.rel==='stylesheet'&&['style.css','./style.css'].includes(a.href))css=true;
    if(n.tagName==='style'||Object.keys(a).some(k=>k==='style'||k.startsWith('on')))inline=true;
    n.childNodes?.forEach(walk);
  }
  walk(parse(files['index.html']));
  if(inline||!script||!css)return 'Link style.css and deferred app.js. Remove inline scripts, handlers and CSS.';
}
function check(name,error){
  return {name,passed:!error,...(error?{error:String(error).slice(0,500)}:{})};
}
async function inspectLayout(frame,controls,requiredOptions){
  const problems=await frame.evaluate(([spec,options])=>{
    const errors=[];
    const shown=el=>!!el&&el.checkVisibility({visibilityProperty:true,opacityProperty:true})&&el.getClientRects().length>0;
    for(const [id,type] of Object.entries(spec)){
      const nodes=document.querySelectorAll('#'+id),el=nodes[0];
      if(!nodes.length){errors.push('Missing #'+id+'. Found IDs '+JSON.stringify([...document.querySelectorAll('[id]')].slice(0,12).map(n=>n.id)).slice(0,180));continue}
      if(nodes.length>1){errors.push('Duplicate #'+id+' ('+nodes.length+' elements)');continue}
      if(!shown(el)){errors.push('#'+id+' is hidden');continue}
      const actual=el.localName==='input'?el.type:el.localName;
      if(actual!==type)errors.push('#'+id+' must be '+type+', found '+actual);
      if(actual==='select'&&options?.[id]){
        const values=[...el.options].map(o=>o.value);
        const missing=options[id].filter(v=>!values.includes(v));
        if(missing.length)errors.push('#'+id+' missing option values '+JSON.stringify(missing)+'. Found '+JSON.stringify(values).slice(0,180));
      }
      if(type==='button'?!el.innerText.trim():![...el.labels||[]].some(l=>shown(l)&&l.innerText.trim()))
        errors.push(type==='button'?'Add visible text to button #'+id:'Add a visible <label for="'+id+'"> for #'+id);
    }
    if(document.querySelectorAll('#result').length!==1)errors.push('Expected one #result');
    return errors;
  },[controls,requiredOptions]);
  return problems.join('. ');
}
async function presentation(frame){
  for(const width of [375,900]){
    const el=await frame.frameElement();
    await el.evaluate((node,w)=>{node.width=String(w)},width);
    await el.dispose();
    const problem=await frame.evaluate(()=>{
      const result=document.getElementById('result');
    if(!result)return 'Missing #result';
      const s=getComputedStyle(result);
      if(['Top','Right','Bottom','Left'].some(side=>parseFloat(s['padding'+side])<4))
        return 'Set at least 4px padding on every side of #result in style.css';
      if(document.documentElement.scrollWidth>innerWidth+1)return 'Horizontal overflow at '+innerWidth+'px';
    });
    if(problem)return problem;
  }
}
async function act(frame,controls,action){
  const [id,key]=action.id.split(':');
  const field=frame.locator('#'+id);
  if(key)return field.press(key);
  if(controls[id]==='button')return field.click();
  if(controls[id]==='select'){
    const values=await field.evaluate(el=>[...el.options||[]].map(o=>o.value));
    if(!values.includes(action.value))throw Error('Cannot select '+JSON.stringify(action.value)+' in #'+id+'. Found option values '+JSON.stringify(values).slice(0,180));
    return field.selectOption({value:action.value});
  }
  if(controls[id]==='checkbox')return field.setChecked(action.value==='true');
  await field.fill(action.value);
  await field.blur();
}
async function inspectState(frame,step){
  const actual=await frame.evaluate(keys=>{
    const get=id=>document.getElementById(id);
    const r=get('result');
    if(!r)throw Error('Missing #result');
    const text=r.innerText.replace(/\s+/g,' ').trim();
    if(text&&(!r.checkVisibility({visibilityProperty:true,opacityProperty:true})||!r.getClientRects().length))
      throw Error('#result is hidden');
    const state={};
    for(const [k,v] of Object.entries(keys)){
      switch(k){
        case 'items':state[k]=r.querySelectorAll('li').length;break;
        case 'rows':state[k]=[...r.querySelectorAll('tr')].filter(row=>row.querySelectorAll('td').length===2).length;break;
        case 'value':case 'type':state[k]=[v[0],get(v[0])[k]];break;
        case 'attr':state[k]=[v[0],r.getAttribute(v[0])];break;
        case 'options':state[k]=[v[0],...[...get(v[0]).options].map(o=>o.value)];break;
        case 'font':state[k]=parseFloat(getComputedStyle(r).fontSize);break;
        case 'meter':state[k]=get('meter')?.matches('progress[max="100"]')?get('meter').value:null;break;
        case 'red':state[k]=getComputedStyle(r).color==='rgb(255, 0, 0)';break;
        case 'classOn':case 'classOff':state[k]=r.classList.contains(v)===(k==='classOn')?v:null;break;
        case 'partial':state[k]=get(v).indeterminate?v:null;break;
        case 'checked':case 'unchecked':state[k]=get(v).checked===(k==='checked')?v:null;break;
        case 'disabled':case 'enabled':state[k]=get(v).matches(':disabled')===(k==='disabled')?v:null;break;
        default:throw Error('Unknown DOM check '+k);
      }
    }
    const structure=('items' in keys||'rows' in keys)?{
      tag:r.localName,children:Array.from(r.childNodes).filter(n=>n.nodeType===1||n.textContent.trim()).slice(0,6)
        .map(n=>n.localName||'text'),otherItems:document.querySelectorAll('li').length-r.querySelectorAll('li').length
    }:null;
    return {result:text,state,structure};
  },step.state);
  const differences=[];
  if(actual.result!==step.result){
    let i=0;
    while(actual.result[i]===step.result[i])i++;
    const at=s=>s[i]===undefined?'end of text':JSON.stringify(s[i]);
    differences.push('#result expected '+JSON.stringify(step.result)+' but showed '+JSON.stringify(actual.result).slice(0,160)+
      '. First difference at character '+(i+1)+', expected '+at(step.result)+' but got '+at(actual.result));
  }
  for(const [key,value] of Object.entries(step.state)){
    if(actual.state[key]!==value&&(key==='items'||key==='rows')){
      const {tag,children,otherItems}=actual.structure;
      const kind=key==='items'?'li elements':'tr elements with two td cells each';
      const tip=key==='items'?'Keep each entry in an li inside #result. Assigning textContent or innerHTML to its parent replaces the children.':
        'Use a tbody with id="result". Keep headings outside it.';
      differences.push('Expected '+value+' '+kind+' inside #result, found '+actual.state[key]+
        '. The <'+tag+'> contains '+(children.join(', ')||'no children')+'. '+
        (key==='items'&&otherItems?otherItems+' li outside #result. ':'')+tip);
      continue;
    }
    if(!isDeepStrictEqual(actual.state[key],value))differences.push(key+' expected '+JSON.stringify(value)+' but got '+JSON.stringify(actual.state[key]));
  }
  return differences.join('. ');
}
async function gradeSite(browser,task,files,signal,publicOnly=false,route={}){
  const evidence=publicOnly&&route.diagnostics?require('../../../src/spud/dom-evidence'):null;
  const refs=evidence?evidence.references(files['app.js']):[];
  const steps=publicOnly?[task.journey[0],task.followup]:task.journey.slice(0,6);
  // An opt-in inverse check for any published two-action sequence. Only compare
  // displayed results, because form fields need not be part of undo history.
  if(publicOnly&&route.reversible){
    for(const [id,prior] of [['undo',steps[0]],['redo',steps[1]]])
      steps.push({actions:[{id}],result:prior.result,state:{}});
  }
  if(publicOnly&&route.invariant)steps.push(route.invariant);
  const checks=[check('Three linked files',delivery(files))];
  try{
    await browser.website(files,signal,async(frame,errors)=>{
      checks.push(check('Labeled controls',await inspectLayout(frame,task.controls,task.requiredOptions)));
      checks.push(check('CSS and layout',await presentation(frame)));
      for(const [i,step] of steps.entries()){
        let problem,blocked=false,current;
        const trace=[];
        const visible=()=>frame.evaluate(()=>document.getElementById('result')?.innerText?.trim().slice(0,40)??'missing');
        if(evidence)trace.push(await visible());
        try{
          for(const action of step.actions){
            current=action;
            await act(frame,task.controls,action);
            if(evidence)trace.push('#'+action.id+' → '+await visible());
          }
        }catch(e){
          blocked=true;
          problem=e.name==='TimeoutError'?e.message.split('\n')[0]+' Check that the control is visible, enabled and unobstructed.':e.message;
        }
        if(!blocked){
          try{problem=await inspectState(frame,step)}
          catch(e){problem=e.message}
        }
        problem=errors.shift()||problem;
        const actions=step.actions.map(a=>'#'+a.id+(a.value===undefined?'':'='+JSON.stringify(a.value))).join(' → ')||'page load';
        let observation;
        if(evidence&&problem){
          const id=blocked?current?.id.split(':')[0]:undefined;
          const info=await frame.evaluate(evidence.inspect,{id,refs}).catch(()=>null);
          if(info&&(blocked||/null|undefined|missing/i.test(problem)))problem=info.slice(0,160);
          observation='Expected '+JSON.stringify(step.result)+'. #result '+trace.join(' → ')+(info?' · '+info:'');
        }
        const name='Interaction '+(i+1);
        checks.push({...check(name,problem&&actions+' — '+problem),actions:step.actions,
          ...(observation?{observation,cause:name+' '+(blocked?current?.id:'result')}:{} )});
        if(problem&&route.retry===name&&i<steps.length-1){
          checks.partial=true;
          return;
        }
        if(blocked)break;
      }
    });
  }catch(e){
    signal?.throwIfAborted();
    if(e.controllerUnavailable){
      if(!route.retried)return gradeSite(browser,task,files,signal,publicOnly,{...route,retried:true});
      throw e;
    }
    checks.push(check('Render',e.message));
  }
  if(checks.partial)return checks;
  const stopped=checks.at(-1).name;
  while(checks.length<3+steps.length)checks.push({...check('Check '+(checks.length+1),'Skipped after '+stopped),skipped:true});
  return checks.slice(0,3+steps.length);
}
module.exports={contract,gradeSite};
