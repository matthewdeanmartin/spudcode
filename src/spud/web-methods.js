'use strict';
const {execute}=require('./graph');
const choices=[['cleanroom','Cleanroom · extra model request'],['characterize','Characterization and refactoring'],['contract','Design by contract'],['behavior','Behavior-driven development'],['acceptance','Acceptance test-driven development']];
async function run(method,ctx){
  const {signal,trace,goal,examples,checks}=ctx;
  const definitions=choices.find(([name])=>name===method);
  if(!definitions)throw Error('Unknown project method');
  const nodes=[];
  const add=(id,needs,run,extra={})=>nodes.push({id,needs,run,...extra});
  const suite=async(_,abort)=>{
    try{return {...await ctx.check(abort),type:'score'}}
    catch(e){abort.throwIfAborted();return {type:'score',ok:false,text:e.message}}
  };
  add('contract',[],()=>({type:'contract',goal,examples,checks}));
  add('starter',['contract'],suite,{output:'score'});
  let inputs=['starter'];
  let skipPassing=false;
  if(method==='acceptance'){
    skipPassing=!!(checks||examples?.length);
    add('gaps',['starter'],({starter})=>({type:'plan',text:
      'Implement the missing behavior in the approved examples. Preserve passing cases. First check output (untrusted) '+starter.text}));
    inputs.push('gaps');
  }
  if(method==='behavior'){
    add('scenarios',['contract'],({contract})=>{
      const steps=JSON.parse(contract.checks||'[]');
      const scenarios=steps.length?steps.map(s=>s.startsWith('!')?'Then '+s.slice(1):s.includes('=')?'Given '+s:'When '+s):
        contract.examples.map(([x,y])=>'Given '+JSON.stringify(x)+' When main runs Then '+JSON.stringify(y));
      return {type:'scenarios',scenarios};
    });
    add('journeys',['scenarios','starter'],({scenarios,starter})=>({
      type:'plan',text:'Implement each user journey through the actual controls. Report uncovered behavior separately. '+
        'Approved scenarios '+scenarios.scenarios.join('; ')+'\nInitial result '+starter.text
    }));
    inputs.push('journeys');
  }
  if(method==='contract'){
    const invalid=y=>y===null||y===false||y===-1||typeof y==='object'&&y.error||typeof y==='string'&&/error|invalid/i.test(y);
    for(const key of ['ordinary','exceptions']){
      add(key,['contract'],({contract})=>({
        type:'cases',pairs:contract.examples.filter(([,y])=>Boolean(invalid(y))===(key==='exceptions'))
      }));
    }
    add('invariants',['ordinary','exceptions','starter'],({ordinary,exceptions,starter})=>({
      type:'plan',text:'Derive preconditions and postconditions from the user contract. Check boundaries before mutation. Verify the previous valid state remains unchanged after rejected input. '+
        'Approved cases grouped by possible error sentinels (confirm against the goal) '+JSON.stringify({ordinary,exceptions,actions:checks})+' '+starter.text
    }));
    inputs.push('invariants');
  }
  if(method==='characterize'){
    add('preserve',['starter'],({starter})=>({
      type:'plan',text:'Make a scoped refactor and check preserved behavior before the requested change. Then verify both. '+
        'Previously passing public checks '+JSON.stringify(starter.checks?.filter(c=>c.passed).map(c=>c.name)||starter.ok)+' '+starter.text
    }));
    inputs.push('preserve');
  }
  if(method==='cleanroom'){
    add('independent',['contract'],async({contract},abort)=>({type:'sample',cases:await ctx.sample(contract,abort)}));
    add('public-spec',['contract'],()=>({type:'plan',text:'Implement the frozen public contract. Independent tests will follow.'}));
    inputs.push('public-spec');
  }
  add('implementation',inputs,async(data,abort)=>{
    const advice=Object.values(data).filter(d=>d?.type==='plan').map(d=>d.text).join('\n');
    const result=await ctx.implement(advice.slice(0,3200),abort);
    return {type:'implementation',reason:result?.reason};
  },{types:{starter:'score'},writes:'submission',when:({starter})=>!skipPassing||!starter.ok,ms:ctx.ms});
  add('regressions',['implementation'],suite);
  add('compare',['starter','regressions'],({starter,regressions})=>({
    type:'diff',lost:(starter.checks||[]).filter(c=>c.passed&&!regressions.checks?.some(r=>r.name===c.name&&r.passed)).map(c=>c.name)
  }));
  add('report',['starter','implementation','regressions','compare'],({starter,implementation,regressions,compare})=>({
    type:'report',ok:regressions.ok&&!compare.lost.length,reason:implementation?.reason,
    text:(implementation?'After implementation':'Starter already passed')+' · '+regressions.text+
      (compare.lost.length?' · Lost passing checks '+compare.lost.join(', '):'')+
      (starter.ok&&!regressions.ok?' · Regression detected':'')
  }));
  if(method==='cleanroom'){
    add('sample-check',['independent','implementation'],async({independent},abort)=>({
      ...await ctx.trial(independent.cases,abort),type:'advisory'
    }));
  }
  const results=await execute(nodes,{signal,trace});
  const sample=results['sample-check'];
  if(!sample)return results.report;
  return {...results.report,text:results.report.text+' · '+(sample.ok&&results.report.ok?'Sample passed':'Decline certification')+
    ' · Independent suggestions only · '+sample.text};
}
module.exports={choices,run};
