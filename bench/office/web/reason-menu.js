'use strict';
// Restrict the experiment to two settings. Freeze everything else at the last
// website selection, including the benchmark temperature for unchanged models.
const {panel,init:original,profile:prior}=require('./preset-search');
const {websites}=require('../../../src/spud/tuning');
function init(model){
  const id=model.id,params=model.supported_parameters;
  const old=websites.find(w=>w.model===id);
  const base=old||prior(original(id,params.includes('tools')),0);
  const menus=base.editingMode==='tools'?['standard','compact']:['standard'];
  const efforts=['default'];
  if(params.includes('reasoning')){
    const extra=model.reasoning?.mandatory?['low','high']:['low','none'];
    for(const effort of extra)if(!model.reasoning?.supported_efforts||model.reasoning.supported_efforts.includes(effort))efforts.push(effort);
  }
  const cells=efforts.flatMap(effort=>menus.map(toolMenu=>({toolMenu,effort})));
  return {model:id,base,cells,rows:[]};
}
function profile(j,i){
  return {...j.base,...j.cells[i],shell:'tools',name:'Effort and menu '+i,id:'reason-menu/'+j.model+'/'+i,version:1,origin:'search'};
}
function pairs(j,phase){
  const apps=panel[phase];
  return j.cells.flatMap((cell,i)=>{
    const rows=j.rows.filter(r=>r.i===i&&r.valid&&r.phase===phase);
    if(!apps.every(app=>rows.some(r=>r.app===app)))return [];
    const total=k=>rows.reduce((n,r)=>n+r[k],0);
    return [{i,points:total('score'),seconds:total('seconds'),cost:total('cost')}];
  }).sort((a,b)=>b.points-a.points||a.seconds-b.seconds||a.cost-b.cost||a.i-b.i);
}
function next(j){
  const need=(i,phase)=>{
    const app=panel[phase].find(app=>!j.rows.some(r=>r.i===i&&r.app===app&&r.phase===phase));
    if(app)return {i,phase,app};
  };
  for(let i=0;i<j.cells.length;i++){
    const t=need(i,'search');
    if(t)return t;
  }
  const ranks=pairs(j,'search'),other=ranks.find(r=>r.i!==0);
  if(!other)return;
  j.other=other.i;
  for(const i of [0,j.other]){
    const t=need(i,'validation');
    if(t)return t;
  }
  const perfect=pairs(j,'validation').filter(x=>x.points===18&&ranks.find(r=>r.i===x.i)?.points===18);
  if(perfect.length&&!j.rows.some(r=>r.phase==='confirmation'))
    return {i:perfect[0].i,phase:'confirmation',app:panel.validation[1]};
}
module.exports={panel,init,profile,next,pairs};

