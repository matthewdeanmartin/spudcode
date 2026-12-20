'use strict';
// Data only. No expressions, pattern evaluation or extra commands.
const text={type:'string'};
const properties={
  argv:{type:'array',items:text,maxItems:64,description:'Arguments after the script name, separate from stdin.'},
  fixtures:{type:'object',additionalProperties:text,maxProperties:8,description:'Temporary new data files by relative path (txt, csv, tsv, json).'},
  expect:{type:'object',additionalProperties:false,description:'Assert exit (default 0) and optionally one stdout rule.',
    properties:{exit:{anyOf:[{type:'integer',minimum:0,maximum:255},{type:'string',enum:['nonzero']}]},
      stdout:{type:'object',additionalProperties:false,minProperties:1,maxProperties:1,properties:{
        empty:{type:'boolean'},equals:text,contains:text,lines:{type:'integer',minimum:0}
      }}},minProperties:1}
};
// Reuse the validation rules without repeating the top-level help text.
const stepFields={stdin:text};
for(const field of ['argv','expect']){
  const {description,...rules}=properties[field];
  stepFields[field]=rules;
}
properties.steps={type:'array',minItems:1,maxItems:5,description:'Same script and temporary files. Move argv, stdin and expect into steps.',
  items:{type:'object',additionalProperties:false,properties:stepFields}};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function validate(field,value){
  if(field==='operations'){
    if(!Array.isArray(value)||!value.length||value.length>256)throw Error('Use 1–256 file operations.');
    const fields={write:['content'],move:['to'],remove:[],patch:['from','to']};
    for(const item of value){
      if(!object(item)||typeof item.op!=='string'||!Object.hasOwn(fields,item.op))throw Error('Use write, patch, move or remove.');
      const keys=['op','path',...fields[item.op]];
      if(keys.some(k=>typeof item[k]!=='string')||Object.keys(item).some(k=>!keys.includes(k)))
        throw Error('Expected text fields for '+item.op+' including '+keys.join(', '));
    }
    return;
  }
  if(field==='actions'){
    if(!Array.isArray(value)||!value.length||value.length>24||value.some(s=>typeof s!=='string'||!s||s.length>300))
      throw Error('Use 1–24 actions of up to 300 characters each. Each call resets the page. Remove redundant inspections and keep the setup in this call.');
    return;
  }
  if(field==='steps'){
    if(!Array.isArray(value)||!value.length||value.length>5||Buffer.byteLength(JSON.stringify(value))>65536)
      throw Error('Use 1–5 steps, 64 KiB total');
    for(const step of value){
      if(!object(step))throw Error('Expected a step object');
      for(const [name,v] of Object.entries(step)){
        if(name==='argv'||name==='expect')validate(name,v);
        else if(name!=='stdin'||typeof v!=='string')throw Error('Each step accepts only argv, stdin (text) and expect');
      }
    }
  }else if(field==='argv'){
    if(!Array.isArray(value)||value.length>64||value.some(x=>typeof x!=='string'||x.includes('\0'))||
      Buffer.byteLength(JSON.stringify(value))>16384)throw Error('argv requires up to 64 strings, 16 KiB total');
  }else if(field==='fixtures'){
    if(!object(value)||Object.keys(value).length>8||Buffer.byteLength(JSON.stringify(value))>32768||
      Object.entries(value).some(([path,s])=>!/\.(txt|csv|tsv|json)$/i.test(path)||typeof s!=='string'||s.includes('\0')))
      throw Error('Use up to 8 temporary text data files, 32 KiB total');
  }else if(field==='expect'){
    if(!object(value)||!Object.keys(value).length||Object.keys(value).some(k=>!['exit','stdout'].includes(k)))
      throw Error('expect requires exit or stdout');
    if(Object.hasOwn(value,'exit')&&value.exit!=='nonzero'&&(!Number.isInteger(value.exit)||value.exit<0||value.exit>255))
      throw Error('Expected exit code 0–255 or "nonzero"');
    if(Object.hasOwn(value,'stdout')){
      const s=value.stdout;
      if(!object(s)||Object.keys(s).length!==1)throw Error('Use one stdout predicate');
      const [k,v]=Object.entries(s)[0];
      const valid=k==='empty'?typeof v==='boolean':k==='lines'?Number.isSafeInteger(v)&&v>=0:
        (k==='equals'||k==='contains')&&typeof v==='string'&&Buffer.byteLength(v)<=512&&(k==='equals'||v.length>0);
      if(!valid)throw Error('Use empty (boolean), lines (count), equals or nonempty contains (up to 512 bytes)');
    }
  }else throw Error('Unsupported structured argument');
}
function evaluate(rule,r){
  const exit=rule.exit??0,results=[];
  const unavailable=r.signal||r.error||!Number.isInteger(r.status)||r.status<0||r.status===126||r.status===127;
  const add=(field,expected,observed,ok)=>results.push({field,expected,observed,ok});
  add('exit',exit,r.status,unavailable?null:exit==='nonzero'?r.status>0:r.status===exit);
  if(rule.stdout){
    const [key,want]=Object.entries(rule.stdout)[0],out=r.stdout;
    if(unavailable||r.truncated||typeof out!=='string')add('stdout.'+key,want,null,null);
    else{
      const value=key==='lines'?(out.match(/\n/g)||[]).length+Number(!!out&&!out.endsWith('\n')):
        key==='empty'?out.length===0:key==='contains'?out.includes(want):out;
      const ok=key==='contains'?value:value===want;
      add('stdout.'+key,want,key==='contains'||key==='equals'||key==='empty'?Buffer.byteLength(out)+' bytes':value,ok);
    }
  }
  const state=results.some(x=>x.ok===false)?'failed':results.some(x=>x.ok===null)?'inconclusive':'passed';
  const text=['Expectation '+state,...results.filter(x=>!x.ok).map(x=>x.field+' expected '+JSON.stringify(x.expected)+
    ', observed '+(x.observed??'unavailable'))].join('\n');
  return {state,results,text};
}
function identity(value){
  return JSON.stringify(value,(_,v)=>object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
class Assertions{
  constructor(){
    this.keys=new Map();
    this.pending=new Set();
    this.stale=0;
    this.counts={passed:0,failed:0,inconclusive:0};
  }
  observe(name,args,result){
    if(result.changed){
      this.stale+=this.pending.size;
      this.pending.clear();
    }
    if(!result.assertion)return;
    const key=identity([name,args]);
    if(!this.keys.has(key))this.keys.set(key,this.keys.size+1);
    const id=this.keys.get(key);
    this.counts[result.assertion.state]++;
    if(result.ok)this.pending.delete(id);
    else this.pending.add(id);
    return id;
  }
  report(){
    return this.keys.size?{...this.counts,unresolved:this.pending.size,stale:this.stale}:undefined;
  }
}
module.exports={properties,validate,evaluate,Assertions};
