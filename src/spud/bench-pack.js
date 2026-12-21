'use strict';
const {zipSync,unzipSync}=require('fflate');
const {randomUUID}=require('node:crypto');
const Applets=require('../../ui/applets');
function keys(object,allowed){
  if(!object||typeof object!=='object'||Array.isArray(object)||Object.keys(object).some(k=>!allowed.includes(k)))
    throw Error('Unsupported bench field. Only public declarative fields are allowed.');
}
function validate(input){
  if(input?.format!=='spud-bench'||input.version!==1||!['web','python'].includes(input.target))
    throw Error('Choose a version 1 SpudCode bench.');
  keys(input,['format','version','id','name','target','spec','revision']);
  const {name='',id=randomUUID(),target,spec,revision=1}=input;
  if(typeof id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(id)||typeof name!=='string'||name.length>60||
    !Number.isSafeInteger(revision)||revision<1)throw Error('Check bench ID, name and revision.');
  keys(spec,['prompt','examples']);
  const app=Applets.create('custom',target,undefined,spec);
  const seen=[];
  for(const [x,y] of spec.examples){
    if(seen.some(([a,b])=>Applets.equal(a,x)&&!Applets.equal(b,y)))throw Error('Conflicting results for the same input.');
    seen.push([x,y]);
  }
  return {format:'spud-bench',version:1,id,revision,name,target,spec:{prompt:app.prompt,examples:app.examples}};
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
function handle({action,bench,zip}){
  if(action==='pack')return {zip:pack(bench)};
  if(action==='unpack')return unpack(zip);
  if(action==='validate')return validate(bench);
  throw Error('Unknown bench action.');
}
module.exports={validate,pack,unpack,handle};
