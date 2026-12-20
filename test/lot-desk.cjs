'use strict';
const assert=require('node:assert/strict');
const {open}=require('../bench/applet-browser');
const {task,returns,grade}=require('../bench/office/web/lot-desk');
function solution(){
  const get=id=>document.getElementById(id);
  const snapshots=[{left:[4,3,2,5],paid:0,orders:{},ledger:{}}];
  let index=0;
  function render(){
    const {left,paid,orders}=snapshots[index];
    get('result').textContent=[left,paid,Object.keys(orders).sort().map(k=>[k,orders[k].q,orders[k].price].join(':')).join(',')||'-'].join('|');
  }
  function run(cmd){
    const fail=()=>get('result').textContent='Error';
    if(cmd==='undo'||cmd==='redo'){
      const next=index+(cmd==='undo'?-1:1);
      if(!snapshots[next])return fail();
      index=next;return render();
    }
    const state=structuredClone(snapshots[index]),{left,orders}=state;
    const key=get('order').value.trim().toUpperCase(),q=get('qty').valueAsNumber;
    if(!/^[A-Z][0-9]$/.test(key))return fail();
    const old=orders[key];
    if(cmd==='refund'){
      const stack=state.ledger[key];
      if(!stack||!Number.isInteger(q)||q<1||stack.length<q)return fail();
      for(let j=0;j<q;j++){
        const {i,price}=stack.pop();
        state.paid-=price;left[i]++;
      }
      snapshots.splice(++index,Infinity,state);render();return;
    }
    if(!old&&cmd!=='save')return fail();
    if(cmd==='ship'){
      state.paid+=old.price;
      const stack=state.ledger[key]??=[];
      let extra=old.q>=5?Math.ceil(old.q/2):0;
      for(const i of [2,1,0,3])for(let j=0;j<old.units[i];j++){
        const price=[105,85,155,95][i];
        stack.push({i,price:old.q<5?price:Math.floor(price*9/10)+Number(extra-->0)});
      }
    }
    else if(old)old.units.forEach((n,i)=>left[i]+=n);
    delete orders[key];
    if(cmd==='save'){
      if(!Number.isInteger(q)||q<1||q>14)return fail();
      const units=[0,0,0,0];
      let n=q;
      for(const i of [2,1,0,3]){
        units[i]=Math.min(n,left[i]);left[i]-=units[i];n-=units[i];
      }
      if(n)return fail();
      const total=units.reduce((a,b,i)=>a+b*[105,85,155,95][i],0);
      orders[key]={q,units,price:q<5?total:Math.floor((total*9+5)/10)};
    }
    snapshots.splice(++index,Infinity,state);render();
  }
  for(const btn of document.querySelectorAll('button'))btn.onclick=()=>run(btn.id);
  render();
}
const files={'index.html':'<!doctype html><link rel="stylesheet" href="style.css"><script defer src="app.js"></script>'+
  '<label>Order<input id="order"></label><label>Units<input type="number" id="qty"></label>'+
  ['save','cancel','ship','undo','redo','refund'].map(id=>'<button id="'+id+'">'+id+'</button>').join('')+'<div id="result"></div>',
  'style.css':'#result{padding:8px;overflow-wrap:anywhere}label{display:block}',
  'app.js':'('+solution.toString()+')()'};
(async()=>{
  const browser=await open();
  try{
    const {starter,acceptance}=require('../bench/office/web/ralph');
    assert.ok((await grade(browser,task,starter())).every(c=>c.passed));
    assert.match(await acceptance(browser,starter()),/refund/);
    assert.equal(await acceptance(browser,files),'');
    const reversible={reversible:true};
    assert.ok((await grade(browser,returns,files,null,true,reversible)).every(c=>c.passed));
    const noUndo={...files,'app.js':files['app.js'].replace('btn.onclick=()=>run(btn.id)','btn.onclick=()=>btn.id!=="undo"&&run(btn.id)')};
    assert.ok((await grade(browser,returns,noUndo,null,true)).every(c=>c.passed));
    assert.ok((await grade(browser,returns,noUndo,null,true,reversible)).some(c=>!c.passed));
    const good=await grade(browser,task,files);
    assert.equal(good.length,21);
    assert.deepEqual(good.filter(c=>!c.passed),[]);
    const advanced=await grade(browser,returns,files);
    assert.equal(advanced.length,39);
    assert.deepEqual(advanced.filter(c=>!c.passed).map(c=>c.error),[]);
    const bad={...files,'app.js':files['app.js'].replaceAll('snapshots.splice(++index,Infinity,state)','snapshots[++index]=state')};
    assert.ok((await grade(browser,task,bad)).some(c=>!c.passed));
    const broken=await grade(browser,task,{...bad,'app.js':bad['app.js'].replace('if(n)return fail();','if(n){snapshots[index]=state;return fail()}')});
    assert.ok(broken.some(c=>!c.passed)&&broken.some(c=>c.passed));
    assert.ok((await grade(browser,task,bad,null,true)).every(c=>c.passed));
    assert.ok((await grade(browser,task,{...files,'app.js':'('})).some(c=>!c.passed));
    await assert.rejects(grade(browser,task,files,AbortSignal.abort()));
    console.log('Lot Desk reference 21/21 and 39/39, partial results, malformed program and cancellation passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
