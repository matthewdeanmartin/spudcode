'use strict';
const panel=require('./preset-panel.json');
const search=require('../../../src/spud/search');
const {bundled}=require('../../../src/spud/tuning');
function init(model,tools){
  const base=bundled.find(p=>p.model===model)?.editingMode||'tools';
  const domain=search.grid(tools).filter(c=>c.shell==='auto'&&c.every===3);
  const start=tools?[
    {editingMode:base,temperature:0.2},
    {editingMode:base==='tools'?'whole-files':'tools',temperature:0.2},
    {editingMode:'tools',temperature:0,adaptive:false},
    {editingMode:'whole-files',temperature:0,top_p:0.9}
  ]:[{temperature:0.2},{temperature:0},{temperature:0.4,top_p:0.95},{temperature:0.6,top_p:0.9}];
  const cells=start.map(x=>domain.find(c=>Object.entries({adaptive:true,hints:true,top_p:null,...x}).every(([k,v])=>c[k]===v)));
  return {model,tools,domain,panel,cells,rows:[],goal:'quality'};
}
function ranked(job,phase){
  return search.rank({...job,rows:job.rows.filter(r=>r.phase===phase)},phase);
}
function next(job){
  const {rows,cells}=job;
  if(rows.length>=24)return;
  const done=(i,app,phase)=>rows.find(r=>r.i===i&&r.app===app&&r.phase===phase);
  const [,hardest]=panel.validation;
  const complete=ranked(job,'search');
  const validate=i=>{
    for(const app of panel.validation)if(!done(i,app,'validation'))return {i,app,phase:'validation'};
  };
  // Only the first early candidate can spend the confirmation slot.
  const perfect=complete.find(x=>x.points===18);
  if(perfect&&complete.length>=5){
    job.early??=perfect.i;
    const i=job.early,task=validate(i);
    if(task)return task;
    if(ranked(job,'validation').some(x=>x.i===i&&x.points===18)){
      const proof=done(i,hardest,'confirmation');
      if(!proof)return {i,app:hardest,phase:'confirmation'};
      if(proof.valid&&proof.score===9){
        if(i!==0)return validate(0);
        return;
      }
    }
  }
  // Reserve two unseen tasks each for the baseline and the best challenger.
  const extra=rows.filter(r=>r.phase!=='search').length;
  const ceiling=extra>0?9:10;
  for(let i=0;i<ceiling;i++){
    if(!cells[i])cells.push(search.suggest(job));
    if(!job.tools&&cells[i].editingMode==='tools')continue;
    for(const app of panel.search)if(!done(i,app,'search'))return {i,app,phase:'search'};
  }
  const other=complete.find(x=>x.i!==0);
  return validate(0)||(other&&validate(other.i));
}
function profile(job,i){
  return {...search.profile(job.cells[i],i),id:'web-'+i,origin:'search',version:1,shell:'tools'};
}
module.exports={panel,init,ranked,next,profile};

