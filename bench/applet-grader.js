'use strict';
// These inputs stay outside the agent's context and editable project.
const {equal}=require('../ui/applets');
const dating=require('./check-dating');
const meetings=[
  ['one hour',[1,60,4321],4321],['group',[7,45,12000],63000],
  ['round down',[1,1,89],1],['half up',[3,5,102],26],
  ['no time',[3,0,9900],0],['free',[4,15,0],0],
  ['negative time',[1,-2,10],-1],['empty group',[0,20,1],-1],['negative rate',[3,1,-1],-1]
];
function reader(){
  const text='First\n  indented\n\n日本語\nfive\nsix\nseven\neight\nnine\nten\nlast';
  const rows=[
    ['defaults',{},'1: First\n2:   indented\n3: \n4: 日本語\n5: five\n6: six\n7: seven\n8: eight\n9: nine\n10: ten'],
    ['blank and Unicode',{page:2,size:2},'3: \n4: 日本語'],['last',{page:2},'11: last'],
    ['past end',{page:3},''],['invalid page',{page:0}],['invalid size',{size:0}],
    ['save',{save:'a',page:2,bookmarks:{b:1}},'11: last',{b:1,a:2}],
    ['load',{load:'b',size:1,bookmarks:{b:2}},'2:   indented',{b:2}],['unknown',{load:'missing'}]
  ];
  return rows.map(([name,opts,output,bookmarks={}])=>[name,{text,...opts},output===undefined?null:{output,bookmarks}]);
}
function kiosk(){
  const a={id:7,title:'Seed',body:'Bring <seeds>',comments:[]},b={...a,id:8,title:'Market'};
  const c={name:'Zoë',text:'First'},d={name:'A',text:'Second'};
  const posts=[a,b],both=[{...a,comments:[c,d]},b],one=[{...a,comments:[c]},b];
  return [
    ['empty',{},[]],['read',{posts},posts],
    ['publish',{posts,action:['post','New','A']},v=>Array.isArray(v)&&v.length===3&&equal(v.slice(0,2),posts)&&
      ['number','string'].includes(typeof v[2]?.id)&&![7,8].includes(v[2].id)&&equal(v[2],{id:v[2].id,title:'New',body:'A',comments:[]})],
    ['reply',{posts,action:['comment',7,c.name,c.text]},one],
    ['order',{posts:one,action:['comment',7,d.name,d.text]},both],
    ['retain',{posts:both},both],['missing',{posts,action:['comment',1,'name','text']},posts],
    ['blank post',{posts,action:['post',' ','body']},posts],['blank reply',{posts:one,action:['comment',7,'name',' ']},one]
  ];
}
function passwords(){
  const defaults=v=>typeof v==='string'&&/^[a-zA-Z0-9!@#$%]{16}$/.test(v)&&[/[A-Z]/,/[a-z]/,/[0-9]/,/[!@#$%]/].every(r=>r.test(v));
  return [
    ['default',{},defaults],['digits',{length:13,classes:'digit'},v=>typeof v==='string'&&/^\d{13}$/.test(v)],
    ['minimum',{length:4},v=>typeof v==='string'&&v.length===4&&defaults(v.repeat(4))],
    ['letters',{length:37,classes:'upper,lower'},v=>typeof v==='string'&&/^[a-zA-Z]{37}$/.test(v)&&/[a-z]/.test(v)&&/[A-Z]/.test(v)],
    ['exclusion',{length:7,classes:'symbol',exclude:'!@#$'},'%%%%%%%'],
    ['impossible',{length:2},null],['empty class',{classes:'digit',exclude:'0123456789'},null],
    ['unknown',{classes:'other'},null],['fresh',{},(v,all)=>defaults(v)&&defaults(all[0])&&v!==all[0]]
  ];
}
async function grade(task,run){
  if(task==='dating'){
    const out=await run(dating.inputs());
    return dating.gradeTranscripts('',dating.inputs().map((_,i)=>({status:typeof out[i]==='string'?0:1,stdout:out[i]}))).checks;
  }
  const lottery=()=>Array.from({length:9},(_,i)=>i?['Draw '+i,6,(v,all)=>Array.isArray(v)&&v.length===6&&
    v.every((x,k)=>Number.isInteger(x)&&x>=1&&x<=49&&(!k||x>v[k-1]))&&(i===1||!equal(v,all[i-1]))]:['Empty',0,[]]);
  const firstdate=()=>[[0,0],[1,1],[8,0],[3,5],[0,5],[-1,0],[3,-2],[6,3],[1.5,2]].map(([x,y])=>[
    'Guess '+x+' and '+y,[x,y],x<0||y<0||!Number.isInteger(x)||x+y>8?'INVALID':(Math.log1p(x)+Math.log1p(y)).toFixed(3)]);
  const rows={lottery,firstdate,meeting:()=>meetings,reader,kiosk,password:passwords}[task]();
  const results=await run(rows.map(r=>r[1]));
  if(!Array.isArray(results)||results.length!==rows.length)throw Error('Incomplete results');
  return rows.map(([name,,want],i)=>({name,passed:typeof want==='function'?want(results[i],results):equal(results[i],want)}));
}
module.exports={grade};
