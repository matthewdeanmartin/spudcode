'use strict';
// Extra public checks derived from the task briefs, continuing the two public
// examples. No reference to graded journeys. Keep these independent of scoring.
const rules={
  privacy:['reveal=true','Visible',{value:['code','905'],type:['code','text']}],
  'font-preview':['smaller|normal','16px',{font:16}],
  'ticket-routing':['team=hr|team=ops','ops/Lee',{options:['agent','Lee','Jo'],value:['agent','Lee']}],
  'mail-preview':['names=  Raz  \\n\\n Raz |prefix=  Dear |render','Dear Raz Dear Raz',{items:2}],
  'page-files':['prev|prev','A B',{items:2,disabled:'prev',enabled:'next'}],
  'time-log':['minutes=13|log|undo','1:02'],
  'smart-search':['query=bEn|next|prev','Ben'],
  reorder:['down|up','Build Test Plan',{value:['tasks','Test'],options:['tasks','Build','Test','Plan']}],
  'stock-cart':['remove','10'],
  'incident-board':['code=R7|severity=4|add|severity=2|code=R7|add','None',{items:0}]
};
function invariant(id){
  const rule=rules[id];
  if(!rule)return;
  const [steps,result,state={}]=rule;
  const actions=steps.split('|').map(x=>{
    const [id,value]=x.split('=');
    return value===undefined?{id}:{id,value:value.replaceAll('\\n','\n')};
  });
  return {actions,result,state};
}
module.exports={invariant};
