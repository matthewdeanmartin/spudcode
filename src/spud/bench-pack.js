'use strict';
const {zipSync,unzipSync}=require('fflate');
const {randomUUID}=require('node:crypto');
const Applets=require('../../ui/applets');
function keys(object,allowed){
  if(!object||typeof object!=='object'||Array.isArray(object)||Object.keys(object).some(k=>!allowed.includes(k)))
    throw Error('Unsupported bench field. Only public declarative fields are allowed.');
}
function validate(input){
  if(input?.format!=='spud-bench'||input.version!==1||!['web','typescript','python','lua','sql','markdown','schema','site'].includes(input.target))
    throw Error('Choose a version 1 SpudCode bench.');
  keys(input,['format','version','id','name','target','spec','revision','files','tokens']);
  const {name='',id=randomUUID(),target,spec,revision=1}=input;
  if(typeof id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(id)||typeof name!=='string'||name.length>60||
    !Number.isSafeInteger(revision)||revision<1)throw Error('Check bench ID, name and revision.');
  const starter={};
  if(input.tokens!==undefined)starter.tokens=require('./token-budget').check(input.tokens);
  if(input.files!==undefined){
    if(!input.files||typeof input.files!=='object'||Array.isArray(input.files)||Buffer.byteLength(JSON.stringify(input))>65536)
      throw Error('Use a text starter and bench totaling at most 64 KiB.');
    starter.files=Applets.create(target==='site'?'modular':'custom',target,input.files,spec).project.snapshot();
  }
  if(target==='site'){
    keys(spec,['prompt','examples']);
    if(typeof spec.prompt!=='string'||!spec.prompt.trim()||!Array.isArray(spec.examples)||!spec.examples.length)
      throw Error('Add a website goal and actions.');
    const {browser}=require('./project-records').options({instructions:spec.prompt,browser:{checks:JSON.stringify(spec.examples)}});
    return {format:'spud-bench',version:1,id,revision,name,target,...starter,spec:{prompt:spec.prompt,examples:JSON.parse(browser.checks)}};
  }
  keys(spec,['prompt','examples']);
  const app=Applets.create('custom',target,undefined,spec);
  if(spec.examples.length>64)throw Error('Use up to 64 public examples.');
  const seen=[];
  for(const [x,y] of spec.examples){
    if(seen.some(([a,b])=>Applets.equal(a,x)&&!Applets.equal(b,y)))throw Error('Conflicting results for the same input.');
    seen.push([x,y]);
  }
  return {format:'spud-bench',version:1,id,revision,name,target,...starter,spec:{prompt:app.prompt,examples:app.examples}};
}
function pack(input){
  const {spec,...meta}=validate(input);
  const encode=x=>Buffer.from(JSON.stringify(x,null,2));
  return Buffer.from(zipSync({'bench.json':encode({...meta,spec:{prompt:spec.prompt}}),'examples.json':encode(spec.examples)})).toString('base64');
}
function unpack(encoded){
  if(typeof encoded!=='string'||encoded.length>100000)throw Error('Choose a ZIP up to 64 KiB.');
  const names=new Set();
  const files=unzipSync(Buffer.from(encoded,'base64'),{filter(file){
    if(!['bench.json','examples.json'].includes(file.name)||names.has(file.name)||file.originalSize>65536)
      throw Error('Only bench.json and examples.json up to 64 KiB each are allowed.');
    names.add(file.name);
    return true;
  }});
  function read(path){
    if(!files[path]||files[path].length>65536)throw Error('Missing or oversized '+path);
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files[path]));
  }
  const input=read('bench.json');
  keys(input.spec,['prompt']);
  input.spec.examples=read('examples.json');
  return validate(input);
}
function fromToml(text){
  const doc=require('smol-toml').parse(text);
  if(!/^[A-Za-z_]\w*$/.test(doc.symbol)||!Array.isArray(doc.examples)||typeof doc.specification!=='string')
    throw Error('Use a single-function TOML bench with public examples.');
  const examples=doc.examples.map(({unit})=>{
    const statements=String(unit).trim().split('\n').map(s=>s.trim()).filter(s=>s&&!/^(?:from \w+ import \w+|def test_\w+\(\):)$/.test(s));
    const match=/^assert (\w+)\((.*)\) == (.+)$/.exec(statements[0]);
    if(statements.length!==1||match?.[1]!==doc.symbol)throw Error('Use one simple equality assertion per example. Python tests are never executed on import.');
    return [JSON.parse(match[2]),JSON.parse(match[3])];
  });
  return validate({format:'spud-bench',version:1,target:'python',spec:{
    prompt:doc.specification.replaceAll(doc.symbol+'(','main('),examples}});
}
function versions(root,id){
  if(typeof id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(id))throw Error('Invalid bench ID');
  const fs=require('node:fs'),path=require('node:path');
  const dir=path.join(root,'benches','bench-'+id);
  function list(){
    if(!fs.existsSync(dir))return [];
    return fs.readdirSync(dir).filter(f=>/^[1-9][0-9]*\.json$/.test(f)).map(f=>Number(f.split('.')[0])).sort((a,b)=>b-a);
  }
  function read(rev){
    if(!Number.isSafeInteger(rev)||rev<1)throw Error('Invalid revision');
    return validate(JSON.parse(fs.readFileSync(path.join(dir,rev+'.json'),'utf8')));
  }
  function publish(b){
    const next=validate(b);
    if(next.id!==id)throw Error('Bench ID changed.');
    const previous=list()[0];
    if(previous){
      const old=read(previous);
      if(JSON.stringify({...next,revision:previous})===JSON.stringify(old))return old;
      if(next.revision!==previous)throw Error('A newer version exists. Reopen it or duplicate your draft.');
    }
    next.revision=(previous||0)+1;
    fs.mkdirSync(dir,{recursive:true,mode:0o700});
    fs.writeFileSync(path.join(dir,next.revision+'.json'),JSON.stringify(next),{flag:'wx',mode:0o600});
    return next;
  }
  return {list,read,publish};
}
function lookup(root,app){
  const m=/^studio-([-a-zA-Z0-9_]{1,80})-v([1-9][0-9]*)$/.exec(app);
  if(root&&m)return versions(root,m[1]).read(Number(m[2]));
}
function catalog(root){
  const fs=require('node:fs'),dir=require('node:path').join(root,'benches');
  if(!fs.existsSync(dir))return [];
  const rows=[];
  for(const name of fs.readdirSync(dir)){
    if(!/^bench-[-a-zA-Z0-9_]{1,80}$/.test(name))continue;
    const store=versions(root,name.slice(6));
    for(const revision of store.list()){
      const b=store.read(revision);
      rows.push({id:'studio-'+b.id+'-v'+revision,title:(b.name||'Untitled')+' · v'+revision,target:b.target,tokens:b.tokens,
        total:b.spec.examples.filter(x=>b.target!=='site'||x.startsWith('!')).length});
    }
  }
  return rows;
}
function handle({action,bench,zip,id,revision},root){
  if(action==='catalog')return root?catalog(root):[];
  if(action==='publish'&&root){
    const next=validate(bench);
    return versions(root,next.id).publish(next);
  }
  if(action==='versions'&&root)return versions(root,id).list();
  if(action==='read'&&root)return versions(root,id).read(revision);
  if(action==='toml')return fromToml(bench);
  if(action==='pack')return {zip:pack(bench)};
  if(action==='unpack')return unpack(zip);
  if(action==='validate')return validate(bench);
  throw Error('Unknown bench action.');
}
module.exports={validate,pack,unpack,handle,lookup,catalog};
