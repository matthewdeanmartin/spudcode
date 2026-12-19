'use strict';
// Offline positive controls. These handlers have no access to the journey
// steps or expected values. They are never included in agent requests.
const options={
 'status-light':{status:['here','busy','away']},
 'ticket-routing':{team:['ops','hr'],agent:['Lee','Jo']},
 'coffee-order':{size:['s','m','l']},
 'sort-pay':{},'filter-orders':{team:['all','hr','ops']},
 'dual-list':{pool:['Ana','Bo','Jo'],chosen:[]},
 reorder:{tasks:['Plan','Build','Test']},
 timesheet:{day:['Mon','Tue','Wed']},equipment:{device:['laptop','phone']},
 'tax-quote':{discount:['0','10','25']},kanban:{filter:['All','Todo','Doing','Done']},
 'stock-cart':{sku:['A','B']}
};
function reference(id){
  const el=k=>document.getElementById(k),r=el('result'),v=k=>el(k).value,n=k=>Number(v(k)),on=k=>el(k).checked;
  const show=x=>{r.textContent=String(x)};
  const list=(a,empty='None')=>{
    r.replaceChildren();
    for(const text of a){const l=document.createElement('li');l.textContent=text;r.append(l)}
    if(!a.length)show(empty);
  };
  const table=a=>{
    r.replaceChildren();
    for(const row of a){const tr=r.insertRow();for(const x of row)tr.insertCell().textContent=x}
  };
  const setOptions=(k,a)=>el(k).replaceChildren(...a.map(x=>new Option(x,x)));
  const sum=a=>a.reduce((s,x)=>s+x,0);
  let a=[],b=[],m=new Map(),x=0,y=0,flag=false,old='',z=0;
  const names=['Ana','Bo','Jo'];
  if(id==='font-preview')x=16;
  if(id==='leave-bank')x=8;
  if(id==='training-seats')el('capacity').value=2;
  if(id==='shift-planner')el('minimum').value=1;
  if(id==='undo-redo')a=[''];
  if(id==='equipment')m=new Map([['laptop',2],['phone',1]]);
  if(id==='stock-cart')m=new Map([['A',3],['B',2]]);
  if(id==='reorder')a=['Plan','Build','Test'];
  function update(k){
    switch(id){
      case 'desk-counter':show(x=k==='reset'?0:Math.max(0,x+(k==='arrive'?1:-1)));break;
      case 'signature':show([v('person').trim(),v('role').trim()].filter(Boolean).join(' — ')||'Draft');break;
      case 'subject-limit':x=20-v('subject').length;r.classList.toggle('over',x<0);show(x);break;
      case 'privacy':el('code').type=on('reveal')?'text':'password';show(on('reveal')?'Visible':'Hidden');break;
      case 'status-light':r.dataset.status=v('status');show({here:'Available',busy:'In meeting',away:'Out'}[v('status')]);break;
      case 'font-preview':x=k==='normal'?16:Math.min(20,Math.max(14,x+(k==='larger'?2:-2)));r.style.fontSize=x+'px';show(x+'px');break;
      case 'copy-cost':show(!v('pages')||n('pages')<0?'Invalid':n('pages')*(on('color')?12:5));break;
      case 'notify':show(['Email','Chat','SMS'].filter(s=>on(s.toLowerCase())).join(', ')||'None');break;
      case 'meeting-length':show(v('end')&&v('start')?(1440+(el('end').valueAsNumber-el('start').valueAsNumber)/60000)%1440:'Pending');break;
      case 'policy':if(k==='reset')el('agree').checked=false;el('submit').disabled=!on('agree');show(k==='submit'?'Accepted':on('agree')?'Ready':'Pending');break;
      case 'travel-claim':
        if(k==='clear'){el('miles').value=el('rate').value='';show('Draft')}
        if(k==='calculate')show(['rate','miles'].some(i=>!v(i)||n(i)<0)?'Invalid':Math.round(n('rate')*n('miles')));break;
      case 'badge-form':if(k==='issue'){show(v('name').trim().toUpperCase()||'Required');el('name').value=''}break;
      case 'ticket-routing':if(k==='team')setOptions('agent',v('team')==='hr'?names.slice(0,2):['Lee','Jo']);show(v('team')+'/'+v('agent'));break;
      case 'expense-split':
        if(k==='split'){const c=n('cents'),p=n('people');show(c<0||p<1?'Invalid':Array.from({length:p},(_,i)=>Math.floor(c/p)+(i<c%p)).join(','))}break;
      case 'booking-dates':x=(el('to').valueAsNumber-el('from').valueAsNumber)/86400000;show(isNaN(x)?'Pending':x<0?'Reversed':x+1);break;
      case 'directory':if(k==='clear')el('query').value='';list(['Ana Bell','Sam Lee','Jo Bell'].filter(s=>s.toLowerCase().includes(v('query').trim().toLowerCase())));break;
      case 'room-vote':k==='undo'?a.pop():a.push(k);show(['small','large'].map(t=>a.filter(s=>s===t).length).join(':'));break;
      case 'mail-preview':if(k==='render')list(v('names').split('\n').map(s=>s.trim()).filter(Boolean).map(s=>(v('prefix').trim()+' '+s).trim()));break;
      case 'coffee-order':show(n('qty')>0?n('qty')*({s:200,m:300,l:400}[v('size')]+40*on('milk')):'Invalid');break;
      case 'goal-meter':x=n('goal')>0&&v('done')&&n('done')>=0?Math.min(100,Math.round(100*n('done')/n('goal'))):-1;el('meter').value=Math.max(0,x);show(x<0?'Invalid':x+'%');break;
      case 'agenda':
        if(k==='add'&&v('topic').trim()){a.push(v('topic').trim());el('topic').value=''}
        if(k==='remove')a.pop();if(k==='clear')a=[];list(a,'Empty');break;
      case 'checklist':
        if(k==='reset')for(const j of ['pack','sign','send'])el(j).checked=false;
        x=['pack','sign','send'].filter(on).length;r.classList.toggle('complete',x===3);show(x+'/3');break;
      case 'roster':old=v('person').trim().toLowerCase();if(k==='add'&&old)m.set(old,1);if(k==='remove')m.delete(old);list([...m.keys()].sort());break;
      case 'supply-table':
        if(k==='add'&&n('qty')>0)m.set(v('item'),(m.get(v('item'))||0)+n('qty'));
        if(k==='clear')m.clear();table(m);break;
      case 'sort-pay':
        flag=old===k?!flag:false;old=k;a=[['Ana',10],['Cal',2],['Bo',30]].sort((a,b)=>k==='paySort'?a[1]-b[1]:a[0].localeCompare(b[0]));table(flag?a.reverse():a);break;
      case 'page-files':x+=k==='next'?1:k==='prev'?-1:0;el('prev').disabled=x===0;el('next').disabled=x===2;list([...'ABCDE'].slice(2*x,2*x+2));break;
      case 'ticket-queue':
        old=v('ticket').trim();if(old&&!a.includes(old)){if(k==='enqueue')a.push(old);if(k==='urgent')a.unshift(old)}
        if(k==='serve')a.shift();show(a.join(' ')||'Idle');break;
      case 'snippets':
        if(k==='save'){old=v('note');show('Saved')}
        if(k==='erase')old='';
        if(['restore','erase'].includes(k)){el('note').value=old;show(old?'Restored':'Empty')}break;
      case 'time-log':if(k==='log'&&n('minutes')>0)a.push(n('minutes'));if(k==='undo')a.pop();x=sum(a);show(Math.floor(x/60)+':'+String(x%60).padStart(2,'0'));el('undo').disabled=!a.length;break;
      case 'filter-orders':list([...'ABCD'].filter((s,i)=>(v('team')==='all'||v('team')===['hr','ops','ops','hr'][i])&&(!on('open')||i%2===0)));break;
      case 'approval':
        if(k==='request'&&n('amount')<=0){show('Invalid');break}
        if(k!=='amount'){el('amount').disabled=k!=='revise';el('approve').disabled=el('reject').disabled=k!=='request';
          show({request:'Pending',reject:'Rejected',approve:'Approved',revise:'Draft'}[k])}break;
      case 'dual-list':
        if(k==='move'&&v('pool'))a.push(v('pool'));if(k==='back')a=a.filter(s=>s!==v('chosen'));
        if(['move','back'].includes(k)){setOptions('chosen',a.sort());setOptions('pool',names.filter(s=>!a.includes(s)))}
        show(a.join(',')||'None');break;
      case 'budget-bar':if(k==='spend')a.push(n('cost'));if(k==='undo')a.pop();x=n('limit')-sum(a);show(x);r.classList.toggle('over',x<0);break;
      case 'batch-invite':
        if(k==='all')for(const j of 'abc')el(j).checked=on('all');
        old=[...'abc'].filter(on).join('');el('all').indeterminate=!!old&&old.length<3;el('all').checked=old.length===3;
        el('invite').disabled=!old;show(old.toUpperCase()||'None');break;
      case 'smart-search':
        a=['Ana','Ben','Ann','Ali'].filter(s=>s.toLowerCase().includes(v('query').toLowerCase()));
        x=k==='query'?0:(x+a.length+(k==='next'?1:-1))%a.length;show(a[x]||'None');break;
      case 'reorder':
        old=v('tasks');x=a.indexOf(old);if(k!=='tasks'){a.splice(x,1);x+=k==='up'?-1:1;a.splice(x,0,old);setOptions('tasks',a);el('tasks').value=old}
        el('up').disabled=x===0;el('down').disabled=x===a.length-1;show(a.join(' '));break;
      case 'invoice-editor':if(k==='save'&&n('cents')>0)m.set(v('id'),n('cents'));if(k==='remove')m.delete(v('id'));show(m.size+'/'+sum([...m.values()]));break;
      case 'csv-table':
        if(k==='importRows')a=v('raw').split('\n').map(s=>s.split(',').map(s=>s.trim())).filter(row=>row.length===2&&/^-?\d+$/.test(row[1]));
        if(k==='reverse')a.reverse();table(a);break;
      case 'timesheet':
        if(k==='save'&&n('hours')<=24)m.set(v('day'),n('hours'));if(k==='clear')m.delete(v('day'));
        if(k!=='hours')el('hours').value=m.get(v('day'))??'';show(sum([...m.values()]));break;
      case 'equipment':
        x=m.get(v('device'))+(k==='borrow'?-1:k==='giveBack'?1:0);m.set(v('device'),x);
        el('borrow').disabled=!x;el('giveBack').disabled=x===(v('device')==='phone'?1:2);show(x);break;
      case 'undo-redo':
        if(k==='commit'){a.splice(++x,Infinity,v('text'))}
        if(k==='undo'||k==='redo'){x+=k==='undo'?-1:1;el('text').value=a[x]}
        el('undo').disabled=x===0;el('redo').disabled=x===a.length-1;show(x+'/'+(a.length-1));break;
      case 'training-seats':
        if(k==='join'&&!a.includes(v('name')))a.push(v('name'));if(k==='cancel')a=a.filter(s=>s!==v('name'));
        show((a.slice(0,n('capacity')).join(',')||'-')+'/'+(a.slice(n('capacity')).join(',')||'-'));break;
      case 'conflict-desk':
        if(k==='book'){const s=n('start'),e=n('end');if(s>=e)return show('Invalid');
          if(a.some(([i,j])=>s<j&&e>i))return show('Conflict');a.push([s,e])}
        if(k==='undo')a.pop();if(k==='undo'||k==='book')show([...a].sort((p,q)=>p[0]-q[0]).map(row=>row.join('-')).join(',')||'Empty');break;
      case 'tax-quote':
        if(k==='add'){y=Math.round(n('price')*n('units')*(100-n('discount'))/100);x+=y+(on('taxable')?Math.round(y/20):0)}
        if(k==='clear')x=0;show(x);break;
      case 'leave-bank':
        if(k==='post'){y=Math.min(10,x+n('earned'))-n('used');if(y<0)return show('Denied');a.push(x);x=y}
        if(k==='undo'&&a.length)x=a.pop();show(x);break;
      case 'kanban':
        if(k==='add'&&!m.has(v('name')))m.set(v('name'),0);
        if(k==='advance'&&m.has(v('name')))m.set(v('name'),Math.min(2,m.get(v('name'))+1));
        if(k==='reset')m.clear();
        list([...m].map(([s,i])=>s+' '+['Todo','Doing','Done'][i]).filter(s=>v('filter')==='All'||s.endsWith(v('filter'))),'Empty');break;
      case 'stock-cart':
        if(k==='add'){y=(v('sku')==='A'?x:z)+n('qty');if(y>m.get(v('sku')))return show('Unavailable');if(v('sku')==='A')x=y;else z=y}
        if(k==='remove'){if(v('sku')==='A')x=0;else z=0}
        if(k==='checkout'){m.set('A',m.get('A')-x);m.set('B',m.get('B')-z);x=z=0}
        show(5*x+7*z);break;
      case 'reconcile':
        if(k==='compare'){
          m.clear();for(const j of ['due','paid'])for(const line of v(j).split('\n')){
            const [id,num]=line.split(',');if(j==='due')m.set(id,+num);else if(m.has(id))m.set(id,m.get(id)-num);
          }
          a=[...m].filter(row=>row[1]>0);
        }
        if(k==='sort')a.sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));table(a);break;
      case 'incident-board':
        if(k==='add')m.set(v('code'),n('severity'));if(k==='close')m.delete(v('code'));
        list([...m.keys()].filter(s=>!on('high')||m.get(s)>=3).sort((a,b)=>m.get(b)-m.get(a)||a.localeCompare(b)));break;
      case 'shift-planner':
        if(k==='add')a.push([n('start'),n('end')]);if(k==='undo')a.pop();
        show([9,10,11,12].filter(i=>a.filter(([s,e])=>s<=i&&i<e).length<n('minimum')).join(',')||'Covered');break;
      default:throw Error(id);
    }
  }
  document.addEventListener('click',e=>{if(e.target.matches('button'))update(e.target.id)});
  document.addEventListener('input',e=>update(e.target.id));
  document.addEventListener('keydown',e=>{if(id==='badge-form'&&e.key==='Enter')update('issue')});
  if(['page-files','filter-orders'].includes(id))update('');
}
function fixture(t){
  const fields=Object.entries(t.controls).map(([k,type])=>{
    if(type==='button')return '<button type="button" id="'+k+'">'+k+'</button>';
    const tag=type==='select'?'<select id="'+k+'">'+options[t.id][k].map(x=>'<option>'+x+'</option>').join('')+'</select>':
      type==='textarea'?'<textarea id="'+k+'"></textarea>':'<input type="'+type+'" id="'+k+'">';
    return '<label for="'+k+'">'+k+'</label>'+tag;
  }).join(' ');
  const rows=t.journey.some(s=>s.state.rows!=null);
  const result=rows?'<table><tbody id="result"></tbody></table>':'<div id="result"></div>';
  return {'index.html':'<!doctype html><link rel="stylesheet" href="style.css"><script defer src="app.js"></script><main>'+fields+
    (t.id==='goal-meter'?'<progress id="meter" max="100"></progress>':'')+result+'</main>',
    'style.css':'main {display:flex;flex-wrap:wrap;gap:6px} #result{padding:8px} .over{color:red}',
    'app.js':'('+reference.toString()+')('+JSON.stringify(t.id)+')'};
}
module.exports={fixture};
