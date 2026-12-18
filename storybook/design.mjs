import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'acorn';
import {ancestor} from 'acorn-walk';
import postcss from 'postcss';
import {inventory} from './inventory.js';

const keys=new Set(inventory.map(r=>r.component));
const ui=path.resolve(import.meta.dirname,'../ui');
const baseline=path.join(import.meta.dirname,'exceptions.json');
const tags=new Set(['input','select','textarea','button','dialog','details','summary']);
const functions=['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'];
function owner(nodes){
  for(const n of nodes.slice().reverse()){
    if(n.type==='VariableDeclarator')return n.id.name;
    if(n.type==='FunctionDeclaration')return n.id?.name;
    if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&n.left.property.name)
      return (n.left.object.name==='pages'?'pages.':'')+n.left.property.name;
  }
  return 'anonymous';
}

// Only the Playwright HTTP response is instrumented. Neither build ships probes.
export function scanJS(file,source,report=()=>{}){
  const tree=parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true});
  const changes=[],found=new Map();
  function instrument(id,body){
    if(found.has(id))throw Error('Ambiguous component '+id);
    found.set(id,body.loc.start.line);
    const hit='(window.__spudRendered??=new Set()).add('+JSON.stringify(id)+')';
    if(body.type==='BlockStatement')changes.push([body.start+1,hit+';']);
    else changes.push([body.start,'('+hit+','],[body.end,')']);
  }
  function inspect(fn,nodes){
    const parent=nodes.at(-2);
    const setup=parent?.type==='Property'&&['setup','render'].includes(parent.key.name||parent.key.value);
    const route=parent?.type==='AssignmentExpression'&&parent.left.object?.name==='pages';
    const named=route?'pages.'+parent.left.property.name:fn.id?.name||(parent?.type==='VariableDeclarator'&&parent.id.name);
    if(!setup&&!named)return;
    const id=file.slice(0,-3)+'.'+(setup?owner(nodes):named);
    const expression=fn.body.type==='BlockStatement'?fn.body.body.find(n=>n.type==='ReturnStatement')?.argument:fn.body;
    const renderer=expression?.type==='CallExpression'&&['h','panel','toolPanel','button','formControl','modal','dialogFrame'].includes(expression.callee.name);
    if(!keys.has(id)){
      if(route||setup||renderer&&/^[A-Z]/.test(named))throw Error('Missing Storybook mapping for '+id);
      if(renderer)report('inline renderer '+id);
    }else if(setup||!found.has(id))instrument(id,fn.body);
  }
  ancestor(tree,{
    ...Object.fromEntries(functions.map(kind=>[kind,inspect])),
    CallExpression(node,nodes){
      const fn=node.callee.name||node.callee.property?.name;
      const tag=node.arguments[0]?.value;
      if(['h','el','text','createElement','dom'].includes(fn)&&tags.has(tag))
        report('raw '+tag+' '+file+' '+owner(nodes.slice(0,-1)));
      if(['alert','prompt','confirm'].includes(fn))throw Error(file+': use a shared decision or inline alert');
    }
  });
  for(const [at,text] of changes.sort((a,b)=>b[0]-a[0]))source=source.slice(0,at)+text+source.slice(at);
  return {source,found};
}
export function scanStyles(file,source,report){
  if(file==='tokens.css')return;
  postcss.parse(source).walkDecls(decl=>{
    const colors=decl.value.match(/#[\da-f]{3,8}\b|\b(?:hsl|rgb)a?\([^)]*\)|(?<![-\w])(?:white|black|red|blue)(?![-\w])/ig)||[];
    for(const color of colors)report(file+' color '+color);
    if(/^font(?:-size|-family)?$/.test(decl.prop)&&!['inherit','initial'].includes(decl.value)&&!/^var\(--font-[\w-]+\)$/.test(decl.value))
      report(file+' '+decl.prop+' '+decl.value);
  });
}
export function census(){
  const debt={},sources=new Map(),found=new Map();
  const count=key=>debt[key]=(debt[key]||0)+1;
  for(const entry of fs.readdirSync(ui,{recursive:true})){
    const file=entry.split(path.sep).join('/');
    if(file.split('/')[0]==='vendor'||!/\.(?:html|js|css)$/.test(file))continue;
    const source=fs.readFileSync(path.join(ui,file),'utf8');
    if(file.endsWith('.js')){
      const result=scanJS(file,source,count);
      for(const [id,line] of result.found)found.set(id,line);
      if(result.found.size)sources.set('/'+file,result.source);
    }
    if(file.endsWith('.css'))scanStyles(file,source,count);
    if(file.endsWith('.html')){
      if(file!=='index.html'&&!keys.has(file))throw Error('Add an entry point story for '+file);
      found.set(file,1);
      for(const [tag,kind] of source.matchAll(/<(button|input|select|textarea|details|dialog)\b[^>]*>/gi)){
        if(!tag.includes('usa-'+kind)&&!tag.includes('type="checkbox"')&&!tag.includes('type="file"'))count(file+' raw '+kind);
      }
    }
  }
  const sorted=Object.fromEntries(Object.entries(debt).sort(([a],[b])=>a<b?-1:a>b?1:0));
  const lines=inventory.map(({component,story,foundation})=>{
    if(!found.has(component))throw Error('Stale mapping '+component);
    return {component,line:found.get(component),story,foundation};
  });
  if(keys.size!==lines.length)throw Error('Duplicates in component inventory');
  if(process.argv.includes('--print-exceptions'))console.log(JSON.stringify(sorted,null,2));
  else{
    const approved=JSON.parse(fs.readFileSync(baseline));
    const violations=Object.keys(debt).filter(key=>debt[key]>(approved[key]||0));
    if(violations.length)throw Error('New UI exceptions. Use shared controls and tokens or document a reviewed exception.\n'+violations.join('\n'));
  }
  return {sources,lines};
}
if(process.argv[1]===import.meta.filename){
  const {lines}=census();
  if(!process.argv.includes('--print-exceptions'))console.table(lines);
}
