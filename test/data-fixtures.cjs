'use strict';
// Reference implementations consume only the uploaded rows.
function app(kind){
  const D=window.SpudData,get=id=>document.getElementById(id);
  const numeric=x=>String(x).trim()!==''&&Number.isFinite(+x);
  function field(id,options,initial){
    if(get(id))return get(id);
    const el=document.createElement(options?'select':'input');
    el.id=id;
    if(options)for(const x of options)el.add(new Option(x,x));
    else if(initial===undefined)el.type='checkbox';
    else{el.type='number';el.value=initial}
    el.onchange=refresh;
    const label=document.createElement('label');
    label.append(id,el);get('controls').append(label);
    return el;
  }
  const refresh=D.start(rows=>{
    const keys={
      'expense-cleaner':['ID','Date','Department','Amount'],
      'spending-pivot':['Department','Month','Year','Amount'],
      'sales-regression':['Ads','People','Discount','Sales'],
      'sales-dashboard':['Month','Region','Product','Sales']
    }[kind];
    if(!keys.every(k=>Object.hasOwn(rows[0],k)))throw Error('Missing required column.');
    if(kind==='expense-cleaner'){
      const refunds=field('refunds').checked,seen=new Set(),valid=[];
      for(const r of rows){
        const ID=r.ID.trim(),Department=r.Department.trim(),DateText=r.Date;
        const n=r.Amount.replace(/[$,]/g,'').trim(),date=new Date(DateText+'T00:00:00Z');
        if(!ID||!Department||seen.has(ID)||!numeric(n)||!refunds&&+n<0||isNaN(date)||date.toISOString().slice(0,10)!==DateText)continue;
        seen.add(ID);valid.push({ID,Date:DateText,Department,Amount:+n});
      }
      get('issues').textContent=(rows.length-valid.length)+' rejected';
      return valid;
    }
    if(kind==='spending-pivot'){
      const year=field('year',[...new Set(rows.map(r=>r.Year))].sort().reverse()).value;
      const valid=rows.filter(r=>r.Year===year&&numeric(r.Amount));
      return [...new Set(valid.map(r=>r.Department))].sort().concat('Total').map(Department=>{
        const totals=[0,0,0];
        for(const r of valid)if(Department==='Total'||r.Department===Department)totals[+r.Month-1]+=+r.Amount;
        const [Jan,Feb,Mar]=totals;
        return {Department,Jan,Feb,Mar,Total:Jan+Feb+Mar};
      });
    }
    if(kind==='sales-regression'){
      const valid=rows.filter(r=>keys.every(k=>numeric(r[k])));
      if(valid.length<5)throw Error('Need at least five complete rows.');
      const x=valid.map(r=>[+r.Ads,+r.People,+r.Discount]),y=valid.map(r=>[+r.Sales]);
      const model=new D.Regression(x,y,{statistics:false});
      const [Ads,People,Discount,Intercept]=model.weights.flat();
      const R2=D.stats.rSquared(x.map((v,i)=>[i,y[i][0]]),i=>model.predict(x[i])[0]);
      const Prediction=model.predict(['ads','people','discount'].map((id,i)=>+field(id,null,[5,3,1][i]).value))[0];
      return [{Intercept,Ads,People,Discount,R2,Prediction}];
    }
    const region=field('region',['All',...new Set(rows.map(r=>r.Region))]).value;
    const valid=rows.filter(r=>numeric(r.Sales)&&(region==='All'||r.Region===region));
    const group=k=>{
      const m=new Map();
      for(const r of valid)m.set(r[k],(m.get(r[k])||0)+ +r.Sales);
      return [...m].sort(([a],[b])=>a.localeCompare(b));
    };
    for(const [i,id] of ['trend','regions','products'].entries()){
      const data=group(keys[i]);
      let c=get(id);
      if(!c){c=document.createElement('canvas');c.id=id;get('charts').append(c)}
      D.Chart.getChart(c)?.destroy();
      new D.Chart(c,{type:i?'bar':'line',data:{labels:data.map(r=>r[0]),datasets:[{label:'Sales',data:data.map(r=>r[1])}]},options:{animation:false,responsive:false}});
    }
    if(!get('png')){
      const btn=document.createElement('button');btn.id='png';btn.textContent='Save PNG';
      btn.onclick=()=>get('trend').toBlob(blob=>{
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='trend.png';a.click();
      });
      get('controls').append(btn);
    }
    return group('Month').map(([Month,Sales])=>({Month,Sales}));
  });
}
module.exports=task=>({...require('../ui/applets').create('data','site').project.snapshot(),'app.js':'('+app.toString()+')('+JSON.stringify(task.id)+')'});

