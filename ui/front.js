'use strict';
const records=window.datasetSpud.runs;
const groups=[
  ['baseline','Kiosk blog','Baseline','Agent with tools'],
  ['kiosk','Kiosk blog','Guided','Public checks and recovery'],
  ['dating','Second Date','Guided','Python terminal game']
];
pages.home=()=>panel('Small projects on local hardware',[
  h('div',{class:'lead'},[
    h('section',[
      h('h2','Watch a coding agent at work'),
      h('p','Follow a real run, inspect failed edits and compare tool choices across ten models. Or create a sample project and edit its files in this browser.'),
      button('Try Eliza',()=>go('models')),button('Explore benchmark runs',()=>go('bench')),button('Create a project',()=>go('projects'),false,'usa-button--outline')
    ]),
    h('aside',[h('h2','About this demo'),h('p','No account or server required. The recorded runs used OpenRouter. Your samples stay in this browser. Live Docker checks and hardware benchmarks require the installed app.'),
      h('p',[h('a',{href:'./docs/'},'Read the guide')]),h('a',{href:'https://github.com/matthewdeanmartin/spudcode'},'Installation and source')])
  ]),
  h('p',h('a',{href:'#/analytics/bonsai'},'Investigate Bonsai’s eight benchmark sessions')),
  h('h2','Two new Python challenges · ten models'),
  h('p','We asked each model to build two command line tools. See Challenge scores in Analytics to compare these with earlier Second Date and Kiosk results.'),
  h('div',{class:'templateGrid'},['password','reader'].map(app=>{
    const rows=records.filter(r=>r.app===app&&r.mode==='Adaptive');
    return h('section',[h('b',challenge(app)),h('p',rows.reduce((n,r)=>n+(r.score||0),0)+' / 90 checks passed · '+rows.filter(r=>r.score===9).length+' perfect scores')]);
  })),
  button('Compare models in Analytics',()=>go('analytics')),
  h('h2','Earlier experiments'),
  h('p','Each of 10 models gets one attempt at 9 acceptance checks. Missing submissions count as zero. A turn limit can end a run even when all checks pass.'),
  h('div',{class:'scores'},groups.map(([group,task,mode,note])=>{
    const rows=records.filter(r=>r.id.startsWith(group+'-'));
    return h('section',[h('b',task+' · '+mode),h('strong',rows.reduce((sum,r)=>sum+(r.score||0),0)+' / 90'),h('b','Acceptance checks passed'),h('p',note),
      h('p',rows.filter(r=>r.score===9).length+' perfect scores'),
      h('p',rows.filter(r=>r.score!=null).length+' submissions · '+rows.filter(r=>r.stopReason==='turn_budget').length+' turn limits')]);
  })),
  h('p','One attempt per model and condition. Missing submissions earn no points. The blog score measures the store only.'),
  h('h2','Starter comparison'),
  h('p','Greeting and Neutral compare starter layouts. Skills adds a short guide to the neutral starter in a later experiment. TDD asks for a failing test before implementation. Use the recorded strategy filter in Benchmarks to compare runs.'),
  h('div',{class:'templateGrid'},['dating','kiosk'].map(app=>h('section',[
    h('b',challenge(app)),...['Greeting','Neutral','Skills','TDD'].map(mode=>{
      const rows=records.filter(r=>r.app===app&&r.mode===mode);
      return h('p',mode+' · '+rows.reduce((n,r)=>n+(r.score||0),0)+' / 90 · '+rows.filter(r=>r.stopReason==='deadline'||r.providerError).length+' deadlines or provider errors');
    })
  ]))),
  h('p',h('a',{href:'./docs/kiosk-review.html'},'Why a kiosk run fell from 9 to 1')),
  h('details',{class:'credit'},[h('summary','Demo data and privacy'),h('p','Use fictional examples. Reset removes only SpudCode demo projects on this browser.'),button('Reset demo projects',()=>{if(confirm('Remove all demo projects from this browser?'))api('reset')})])
]);
pages.models=demoModels();
mount();
