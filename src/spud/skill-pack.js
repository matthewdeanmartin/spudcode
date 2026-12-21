'use strict';
const {zipSync,unzipSync}=require('fflate');
const yaml=require('yaml');
const limit=65536;
function check(name){
  if(typeof name!=='string'||name.length>160||!name.split('/').every(s=>/^[\w-][\w. -]*$/.test(s)&&!/[ .]$/.test(s))||
    /^(?:con|aux|com\d|lpt\d|prn|nul)(?:\.|$)/im.test(name))throw Error('Unsafe skill path.');
}
function decode(text){
  if(typeof text!=='string'||text.length>limit*2||!/^[A-Za-z0-9+/]*={0,2}$/.test(text))throw Error('Invalid or oversized skill data.');
  return Buffer.from(text,'base64');
}
function validate(files){
  const parts=Object.entries(files||{}),seen=new Set();
  if(parts.length>32)throw Error('Use up to 32 files.');
  let bytes=0;
  for(const [name,data] of parts){
    check(name);
    const lower=name.toLowerCase();
    if(seen.has(lower))throw Error('Duplicate path.');
    seen.add(lower);
    if((bytes+=decode(data).length)>limit)throw Error('Skills must fit in 64 KiB.');
  }
  if(!Object.hasOwn(files,'SKILL.md'))throw Error('Missing SKILL.md');
  function read(name){return new TextDecoder('utf8',{fatal:true}).decode(decode(files[name])).replaceAll('\r\n','\n')}
  const source=read('SKILL.md'),match=/^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(source);
  if(!match||!match[2].trim())throw Error('Supply YAML front matter and a skill body.');
  const meta=yaml.parse(match[1],{schema:'core',maxAliasCount:0});
  if(typeof meta?.name!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.name)||meta.name.length>64||
    typeof meta.description!=='string'||!meta.description.trim()||meta.description.length>1024)
    throw Error('Supply a lowercase hyphenated name and a short description.');
  const version=String(meta.metadata?.version??meta.version??'1');
  if(!/^[\w.-]{1,32}$/.test(version))throw Error('Invalid skill version.');
  const references=Object.fromEntries(parts.filter(([name])=>/^references\/.+\.(md|txt|json|csv)$/i.test(name)).map(([name])=>[name,read(name)]));
  return {name:meta.name,description:meta.description,version,source,body:match[2].trim(),
    lite:files['LITE.md']?read('LITE.md').trim():'',references,files};
}
function handle({action,zip,files,source}){
  if(action==='unpack'){
    const names=new Set();
    let size=0;
    const archive=unzipSync(decode(zip),{filter(f){
      if(f.name.endsWith('/'))return false;
      check(f.name);
      if(names.has(f.name)||names.size>=32||(size+=f.originalSize)>limit)throw Error('Duplicate or oversized skill.');
      names.add(f.name);return true;
    }});
    const paths=Object.keys(archive),first=paths[0]?.split('/')[0]+'/';
    const root=paths.every(p=>p.startsWith(first))?first:'';
    files=Object.fromEntries(paths.map(p=>[p.slice(root.length),Buffer.from(archive[p]).toString('base64')]));
  }
  if(typeof source==='string')files={...files,'SKILL.md':Buffer.from(source).toString('base64')};
  const skill=validate(files);
  if(action==='pack')return {zip:Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([p,s])=>[p,decode(s)])))).toString('base64')};
  return skill;
}
module.exports={handle,validate};
