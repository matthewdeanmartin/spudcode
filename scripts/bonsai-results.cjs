'use strict';
// Only the two tagged batches. Run with the private baseline directory followed by the new directory.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {redact}=require('./public-traces.cjs');
const {replay}=require('./inspect-bonsai.cjs');
const {toolbox}=require('../src/spud/tools');
const findings={
  "dating": [
    "Second Date expected weights on standard input. The program tried to unpack an empty command line default. Eight of eleven saved edits changed tests.",
    "The entry point recovered, but the loop overwrote a coefficient with a guess, skipped per-turn scores and printed BEST twice."
  ],
  "kiosk": [
    "The store exposed getPosts instead of the requested posts method. The model also imported unavailable test helpers. One patch omitted its path.",
    "The first store implementation passed all nine storage checks. It was saved before guidance arrived. The model’s tests failed and browser behavior was not graded."
  ],
  "password": [
    "The submitted program passed the calibrated policy checks despite three failed calls to run_tests. Variation checks cannot certify security.",
    "The entry point parsed arguments without registering options. The application read a missing classes attribute. The default request failed before generating a password."
  ],
  "reader": [
    "The loader read the save argument. Two calls passed the test filename as a gate. The original 4/9 fell to 1/9 on the same files with paired controls.",
    "The program referenced an undefined save_name. Later commands searched for files outside the project root in isolated workers. No valid page was produced."
  ]
};
const model='prism-ml/ternary-bonsai-2-9b';
async function compile(dirs){
  const rows=[];
  const worker=await toolbox({mode:'sandbox',template:'python-cli'});
  assert.equal(dirs.length,2);
  for(const [i,dir] of dirs.entries()){
    const tag=i?'spud-s47':'spud-s43';
    for(const app of ['dating','kiosk','password','reader']){
      const file=path.join(dir,app+'-'+model.replace('/','-')+'.json');
      const r=JSON.parse(fs.readFileSync(file,'utf8'));
      assert.equal(r.app,app);assert.equal(r.model,model);assert.equal(r.mode,'template');
      assert.equal(r.teaching,false);
      if(i)assert.deepEqual(r.tuning,{repair:true,hints:true,every:3});
      const {elapsedMs,stopReason,toolCalls}=r;
      assert.ok(['stalled','deadline','turn_budget','tool_budget','answered','failed_check','error','empty','truncated','missing'].includes(stopReason));
      assert.ok([elapsedMs,toolCalls].every(Number.isSafeInteger));
      const cli=['password','reader'].includes(app);
      const details=cli&&!i?await replay(r,worker.worker.execute,'v2'):r.details;
      const score=r.score==null?null:details.checks.filter(c=>c.passed).length;
      if(score!=null)assert.equal(details.checks.length,9);
      const checkNames=details.checks.map(c=>c.name);
      assert.ok(checkNames.every(name=>/^[A-Za-z0-9 ,.-]{1,85}$/.test(name)));
      const count=kind=>r.events.filter(e=>e.kind===kind).length;
      const test=app==='kiosk'?'test/app.test.mjs':'tests/test_cli.py';
      const events=redact(r.events);
      assert.ok(events.every(e=>Number.isFinite(e.at)));
      rows.push({study:'Bonsai study',finding:findings[app][i],id:tag+'-'+app,app,tag,model,status:'recorded',mode:i?'Repairs':'Before',rubric:cli?'v2':'v1',
        score,originalScore:r.score,checkNames,passed:details.checks.map(c=>!!c.passed),toolCalls,stopReason,elapsedMs,
        cost:r.trace.reduce((sum,c)=>sum+(Number.isFinite(c.cost)?c.cost:0),0),
        testChanged:r.files[test]!==r.initial[test],providerError:r.events.some(e=>e.kind==='error'&&/OpenRouter/.test(e.text)),
        repairs:count('repair'),checks:count('check'),events});
    }
  }
  return rows;
}
if(require.main===module)compile(process.argv.slice(2)).then(rows=>fs.writeFileSync('ui/bonsai-runs.json',JSON.stringify(rows)+'\n'));
module.exports={compile};
