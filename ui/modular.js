'use strict';
// Pure text operations shared by the browser controller, disposable worker and storage validator.
const Modular=(()=>{
  const starter={
    'index.html':'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Counter</title><link rel="stylesheet" href="style.css"><script type="module" src="app.js"></script></head><body><main><h1>Counter</h1><button id="add">Add one</button> <output id="result">0</output></main></body></html>',
    'style.css':'body {font: 1.1rem system-ui; margin: 2rem;} button {font: inherit; padding: .5rem;}',
    'app.js':"import {next} from './src/count.js';\nconst result=document.querySelector('#result');\ndocument.querySelector('#add').onclick=()=>result.value=next(Number(result.value));\n",
    'src/count.js':'export const next = value => value + 1;\n'
  };
  const signature='Build a modular offline website. Keep index.html, style.css and app.js. Use relative ES imports from app.js and local CSS links. Create optional JS, MJS, TypeScript (.ts, import using .js), CSS, JSON, TXT, CSV or MD files in nested folders. No installs. Up to 128 files, 128 KiB each, 1 MiB total.';
  const bytes=text=>new TextEncoder().encode(text).length;
  function pathName(path){
    if(typeof path!=='string'||path.length>180||!/^([a-zA-Z0-9_][\w.-]*\/){0,7}[a-zA-Z0-9_][\w.-]*\.(js|mjs|ts|css|json|md|csv|txt)$/.test(path)&&path!=='index.html'||
      path.split('/').some(s=>s.endsWith('.')||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)))throw Error('Use a relative source path with a supported extension.');
    return path;
  }
  function validate(files){
    if(!files||Array.isArray(files)||typeof files!=='object'||Object.keys(files).length>128)throw Error('Use up to 128 files.');
    for(const name of ['index.html','style.css','app.js'])if(!Object.hasOwn(files,name))throw Error('Keep '+name);
    const paths=new Map();
    for(const [name,text] of Object.entries(files)){
      const parts=pathName(name).split('/');
      for(let i=1;i<=parts.length;i++){
        const part=parts.slice(0,i).join('/'),key=part.toLowerCase(),value=part+(i<parts.length?'/':'');
        if(paths.has(key)&&paths.get(key)!==value)throw Error('Conflicting paths at '+part);
        paths.set(key,value);
      }
      if(typeof text!=='string'||text.includes('\0')||text.length>131072||bytes(text)>131072)throw Error('Use text up to 128 KiB per file.');
    }
    if(bytes(JSON.stringify(files))>1048576)throw Error('Project exceeds 1 MiB.');
    return {...files};
  }
  function project(initial=starter){
    let files=validate(initial);
    function read(path){
      if(!Object.hasOwn(files,pathName(path)))throw Error('Missing file '+path);
      return files[path];
    }
    function replace(next){files=validate(next)}
    function apply(operations){
      if(!Array.isArray(operations)||!operations.length||operations.length>256)throw Error('Supply 1–256 operations.');
      const next={...files};
      for(const op of operations){
        const path=pathName(op.path);
        if(op.op!=='write'&&!Object.hasOwn(next,path))throw Error('Missing file '+path);
        switch(op.op){
          case 'write':next[path]=op.content;break;
          case 'patch':{
            const {from,to}=op;
            if(typeof from!=='string'||!from||typeof to!=='string'||next[path].split(from).length!==2)throw Error('Expected one exact match in '+path);
            next[path]=next[path].replace(from,()=>to);break;
          }
          case 'move':
            if(Object.hasOwn(next,pathName(op.to)))throw Error('Destination exists');
            next[op.to]=next[path];delete next[path];break;
          case 'remove':delete next[path];break;
          default:throw Error('Use write, patch, move or remove.');
        }
      }
      const changed=[...new Set([...Object.keys(files),...Object.keys(next)])].filter(p=>next[p]!==files[p]);
      replace(next);
      return changed;
    }
    function search(query){
      if(typeof query!=='string'||!query)throw Error('Provide literal search text.');
      const matches=[];
      for(const [path,text] of Object.entries(files)){
        const lines=text.split('\n');
        for(let i=0;i<lines.length;i++){
          const at=lines[i].indexOf(query);
          if(at<0)continue;
          if(matches.length===30)return matches.concat('More matches omitted. Narrow the search.');
          matches.push(path+':'+(i+1)+' '+lines[i].slice(Math.max(0,at-60),at+120));
        }
      }
      return matches;
    }
    return {get names(){return Object.keys(files)},read,replace,apply,search,snapshot:()=>({...files}),
      write:(path,content)=>!!apply([{op:'write',path,content}]).length,
      list:()=>Object.entries(files).map(([p,s])=>p+' · '+bytes(s)+' bytes · '+s.split('\n').length+' lines').join('\n'),
      range(path,start=1,end){
        const lines=read(path).split('\n');
        if(!Number.isSafeInteger(start)||start<1||start>lines.length||end!==undefined&&(!Number.isSafeInteger(end)||end<start))throw Error('Choose a valid inclusive line range starting at 1.');
        return lines.slice(start-1,end).join('\n');
      }};
  }
  return {project,signature};
})();
if(typeof module!=='undefined')module.exports=Modular;
