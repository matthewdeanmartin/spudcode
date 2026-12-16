'use strict';
// Export only fixture identities, numeric measurements and allowlisted event fields.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {redact}=require('./public-traces.cjs');
const models=require('../bench/results/capability-v1.json').map(r=>r.model);
const conditions=['control-dating','neutral-dating','control-kiosk','neutral-kiosk'];
function compile(dirs,skills=false){
  const tdd=skills==='tdd';
  assert.equal(dirs.length,skills?2:4,'Expected greeting dating, neutral dating, greeting kiosk and neutral kiosk');
  const rows=[];
  for(const [i,label] of (tdd?['tdd-dating','tdd-kiosk']:skills?['skills-dating','skills-kiosk']:conditions).entries()){
    const [condition,app]=label.split('-');
    const tag=tdd?'spud-s27':skills?'spud-s23-skills':condition==='control'?'spud-s22-control':'spud-s22';
    const dir='templates/'+(app==='dating'?'python-cli':'browser');
    const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).replace(/\r\n/g,'\n');
    const seed=Object.fromEntries(git('ls-tree','-r','--name-only',tag,dir).trim().split('\n').map(file=>[
      file.slice(dir.length+1),git('show',tag+':'+file)
    ]));
    for(const model of models){
      const file=path.join(dirs[i],model.replace('/','-')+'.json');
      const r=JSON.parse(fs.readFileSync(file,'utf8'));
      assert.equal(r.app,app);assert.equal(r.model,model);assert.equal(r.mode,tdd?'tdd':'template');
      if(tdd){assert.equal(r.teaching,false);assert.ok(r.events.some(e=>e.stage==='red'))}
      assert.deepEqual(r.initial,seed);
      const {score,elapsedMs,stopReason,toolCalls}=r;
      assert.ok(score===null||Number.isInteger(score)&&score>=0&&score<=9);
      assert.ok([elapsedMs,toolCalls].every(Number.isSafeInteger));
      assert.ok(['stalled','deadline','turn_budget','tool_budget','answered','failed_check','error','empty','truncated','missing'].includes(stopReason));
      const events=redact(r.events);
      for(const e of events)assert.ok(Number.isFinite(e.at));
      const providerError=r.events.some(e=>e.kind==='error'&&/OpenRouter/.test(e.text));
      const cost=r.trace.reduce((n,t)=>n+(Number.isFinite(t.cost)?t.cost:0),0);
      const testFile=app==='dating'?'tests/test_cli.py':'test/app.test.mjs';
      const testChanged=r.files[testFile]!==seed[testFile];
      const htmlChanged=app==='kiosk'?r.files['index.html']!==seed['index.html']:undefined;
      const {tests,caughtBroken}=r.details;
      assert.ok([undefined,'absent','empty','passed','failed'].includes(tests));
      assert.ok([undefined,true,false].includes(caughtBroken));
      rows.push({...(skills?{restored:events.some(e=>e.kind==='restore')}:{}),testChanged,htmlChanged,tests,caughtBroken,cost,id:label+'-'+models.indexOf(model),app,model,tag,mode:tdd?'TDD':skills?'Skills':condition==='control'?'Greeting':'Neutral',status:'recorded',
        score,elapsedMs,stopReason,providerError,toolCalls,events});
    }
  }
  return rows;
}
function report(rows){
  const groups=conditions.map(label=>rows.filter(r=>r.id.startsWith(label+'-')));
  const sum=(g,fn)=>g.reduce((a,r)=>a+fn(r),0);
  const table=['| Task | Starter | Checks | Perfect | No submission | Median seconds | Reported USD | Provider errors | Deadlines |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|'];
  for(const g of groups){
    const seconds=g.map(r=>r.elapsedMs/1000).sort((a,b)=>a-b);
    table.push('| '+[g[0].app,g[0].mode,sum(g,r=>r.score||0)+'/90',sum(g,r=>r.score===9),sum(g,r=>r.score==null),
      ((seconds[4]+seconds[5])/2).toFixed(1),sum(g,r=>r.cost).toFixed(5),sum(g,r=>r.providerError),sum(g,r=>r.stopReason==='deadline')].join(' | ')+' |');
  }
  table.push('','Each cell shows checks passed out of nine, wall seconds and stop reason. A dash means no submission.','',
    '| Model | Dating greeting | Dating neutral | Kiosk greeting | Kiosk neutral |','|---|---|---|---|---|');
  for(const id of models){
    const cells=groups.map(g=>{
      const r=g.find(x=>x.model===id);
      return (r.score??'—')+' · '+(r.elapsedMs/1000).toFixed(1)+'s · '+(r.providerError?'provider error':r.stopReason);
    });
    table.push('| '+[id,...cells].join(' | ')+' |');
  }
  table.push('','## What did the kiosk tests catch?','',
    'The nine checks grade the store. They do not validate the browser interface. We also ran the submitted test file against a deliberately broken store. A test that still passes there is weak evidence. Changes below compare final files with their original starter contents, so restored edits count as unchanged.','');
  for(const g of groups.slice(2)){
    const passed=g.filter(r=>r.tests==='passed');
    table.push('- '+g[0].mode+' had '+passed.length+' passing test files. '+passed.filter(r=>r.caughtBroken).length+' caught the broken store. '+passed.filter(r=>!r.testChanged).length+' were unchanged starter tests.');
  }
  table.push('','## Sensitivity to interruptions','',
    'As a secondary comparison, drop both attempts for a model on a task if either had a provider error or deadline. Keep the original table as the primary result. This subset can favor faster models.','');
  for(const app of ['dating','kiosk']){
    const subset=rows.filter(r=>r.app===app);
    const matched=subset.filter(r=>!subset.some(x=>x.model===r.model&&(x.providerError||x.stopReason==='deadline')));
    const scores=['Greeting','Neutral'].map(mode=>mode+' '+sum(matched.filter(r=>r.mode===mode),r=>r.score||0)+'/'+(matched.length/2*9));
    table.push('- '+app+' · '+scores.join(' · '));
  }
  return table.join('\n');
}
if(require.main===module){
  const rows=compile(process.argv.slice(2));
  fs.writeFileSync('ui/template-runs.json',JSON.stringify(rows)+'\n');
  fs.writeFileSync('bench/results/spud-s22.md',[
    '# Starter comparison','',
    'One OpenRouter session per model, challenge and starter. The greeting control uses spud-s22-control and the domain-neutral version uses spud-s22. Both use the same request, harness, tools, unchanged-scaffold guard and multi-file Python grader. Source snapshots were checked against the tagged templates.',
    '',
    'Four concurrent slots per cohort. Runs overlapped and include provider latency, Docker tool calls and public checks. Times exclude setup and private grading. Reported spend sums returned usage data and can omit interrupted requests. Missing submissions contribute zero. A stop reason describes the harness exit independently of the submitted code. The kiosk grade covers the store only. With one attempt per cell, differences are descriptive and sensitive to service errors and sampling.',
    '',report(rows),'',
    'Rebuild each tagged grading image with `npm run image:grader`. Run `node bench/router.js --template --all` and `node bench/router.js --kiosk --template --all` outside CI. Use `node scripts/template-results.cjs` with the four private directories in table order to regenerate this report and the [sanitized replays](../../ui/template-runs.json).',''
  ].join('\n'));
}
module.exports={compile,report};
