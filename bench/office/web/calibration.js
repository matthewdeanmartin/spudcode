'use strict';
const {Presets,defaults}=require('../../../src/spud/tuning');
function candidates(id,presets=new Presets()){
  const base=presets.recommend(id,'openrouter','','site')||defaults('tools');
  const small=/ministral|liquid/.test(id);
  const max_tokens=base.sampling?.max_tokens??(small?8192:16384);
  // The 8B compact winner added temperature zero. Preserve the original control.
  const control=base.origin==='bundled'&&id==='mistralai/ministral-8b-2512'?{temperature:undefined}:{};
  const make=(name,overrides)=>({...base,name,editingMode:'tools',toolMenu:'standard',...overrides,
    sampling:{...base.sampling,...overrides.sampling,max_tokens}});
  return [
    make('Standard',{effort:'default',sampling:control,adaptive:small&&!/ministral-14b/.test(id)?true:base.adaptive}),
    make('Alternate',small?{toolMenu:'compact',adaptive:false,sampling:{temperature:0}}:{effort:'low'})
  ];
}
function winner(rows,id){
  const graded=rows.filter(r=>['invoice','conflict'].includes(r.phase)&&r.id===id&&r.score!=null);
  if(!graded.length)throw Error('No calibration grade for '+id);
  const totals=['standard','alternate'].map(condition=>{
    const group=graded.filter(r=>r.condition===condition);
    const sum=k=>group.reduce((n,r)=>n+r[k],0);
    return {profile:group[0]?.profile,points:sum('score'),count:group.length,cost:sum('cost'),seconds:sum('seconds')};
  });
  return totals.sort((a,b)=>b.count-a.count||b.points-a.points||a.cost-b.cost||a.seconds-b.seconds)[0].profile;
}
module.exports={candidates,winner};
