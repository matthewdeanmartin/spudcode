'use strict';
const required=['store.mjs','index.html','app.mjs','store.test.mjs'];
const prompt=`Create a localStorage kiosk blog. Save four files using write_file. No login, no server code, no external dependencies. Anyone can publish a title and body, choose a post and leave a named comment. Display visitor input as plain text. Preserve posts and replies across reloads.
index.html loads app.mjs as a browser module. Wire the UI to createStore(window.localStorage).
store.mjs exports synchronous createStore(storage) using the supplied Web Storage API only, no DOM. It returns posts() returning an array of {id,title,body,comments:[{name,text}]}, post(title,body) returning the created post with a unique string or numeric id, and comment(postId,name,text) appending a reply to that post. Preserve reply order. Start empty. Blank or whitespace-only fields must leave storage unchanged (throw or ignore).
store.test.mjs uses node:test and fake storage. Run tests.`;
const labels=['empty','publish','distinct','reply','isolation','order','reload posts','reload replies','blank fields'];
// A fresh process can recover state only via the supplied storage data.
const probe=`import {createStore} from './store.mjs';
import {readFileSync} from 'node:fs';
const {data,a,b,c,d}=JSON.parse(readFileSync(0,'utf8'));
const map=new Map(data||[]);
const storage={getItem:k=>map.get(String(k))??null,setItem:(k,v)=>map.set(String(k),String(v)),
 removeItem:k=>map.delete(String(k)),clear:()=>map.clear(),key:i=>[...map.keys()][i]??null,get length(){return map.size}};
const store=createStore(storage),out={};
function attempt(fn){try{return fn()}catch{return null}}
function snapshot(key){out[key]=attempt(()=>structuredClone(store.posts()))}
snapshot('initial');
if(!data){
 const p=attempt(()=>store.post(...a));
 out.id=p?.id;
 snapshot('one');
 attempt(()=>store.post(...b));snapshot('two');
 attempt(()=>store.comment(out.id,...c));snapshot('reply');
 attempt(()=>store.comment(out.id,...d));snapshot('both');
 out.data=[...map];
 for(const args of [[' ','body'],['title','']])attempt(()=>store.post(...args));
 for(const args of [[' ','msg'],['user',' ']])attempt(()=>store.comment(out.id,...args));
 snapshot('invalid');out.after=[...map];
}
console.log('SPUD-RESULT '+JSON.stringify(out));`;
const {isDeepStrictEqual:equal}=require('node:util');
function compare(x,y,{a,b,c,d}){
  const find=(list,p)=>Array.isArray(list)&&list.find(v=>v?.title===p[0]&&v?.body===p[1]);
  const valid=v=>typeof v==='string'||Number.isFinite(v);
  const pair=list=>{
    const f=find(list,a),g=find(list,b);
    return list?.length===2&&valid(f?.id)&&valid(g?.id)&&f.id!==g.id;
  };
  const replies=(list,p=a)=>find(list,p)?.comments;
  const matches=(v,t)=>v?.name===t[0]&&v?.text===t[1];
  const ordered=list=>replies(list)?.length===2&&matches(replies(list)[0],c)&&matches(replies(list)[1],d);
  return [equal(x.initial,[]),x.one?.length===1&&valid(x.id)&&find(x.one,a)?.id===x.id,pair(x.two),
    matches(replies(x.reply)?.[0],c),matches(replies(x.reply)?.[0],c)&&equal(replies(x.reply,b),[]),
    ordered(x.both),pair(y.initial),ordered(y.initial)&&equal(replies(y.initial,b),[]),
    pair(x.both)&&ordered(x.both)&&equal(x.invalid,x.both)&&equal(x.data,x.after)]
    .map((passed,i)=>({name:labels[i],passed:!!passed}));
}
async function grade(files,execute,starter=false){
  const [store,, ,testPath]=starter?['src/store.mjs',null,null,'test/app.test.mjs']:required;
  const missing=(starter?[store,'index.html','src/main.mjs',testPath]:required).filter(n=>!files[n]?.trim());
  const result={missing,ui:'unverified',tests:'absent',checks:[]};
  if(!files[store]?.trim())return result;
  const values={a:['Seed 🥔','Bring <seeds>'],b:['Market','At noon'],c:['Ada','First <b>'],d:['Zoë','Hi!']};
  async function observe(data){
    const r=await execute({project:{...files,'_probe.mjs':probe.replace('./store.mjs','./'+store)},path:'_probe.mjs',stdin:JSON.stringify({...values,data})});
    if(r.status!==0)return {failure:r.error||'exit '+r.status};
    try{return JSON.parse(r.stdout.split('SPUD-RESULT ').at(-1))||{}}catch{return {failure:'invalid transcript'}}
  }
  const x=await observe(),y=Array.isArray(x.data)?await observe(x.data):{};
  result.failure=x.failure||y.failure;
  result.checks=compare(x,y,values);
  if(!missing.includes(testPath)){
    const test=project=>execute({project,command:'node --test --test-reporter=tap '+testPath});
    const r=await test(files);
    result.tests=r.status!==0?'failed':!/^# pass [1-9]/m.test(r.stdout)?'empty':'passed';
    if(result.tests==='passed'){
      const bad=await test({...files,[store]:'export function createStore(){return {posts:()=>[],post:()=>({id:1}),comment:()=>{}}}'});
      result.caughtBroken=bad.status===1&&/^# fail [1-9]/m.test(bad.stdout);
    }
  }
  return result;
}
module.exports={prompt,required,grade,compare};
