'use strict';
// Keep raw X-ray data in the ignored benchmark tree. Only export compile's allowlist.
const fs=require('node:fs');
const {compile}=require('./template-results.cjs');
const measured=compile(process.argv.slice(2),'tdd');
const history=[...require('../ui/template-runs.json'),...require('../ui/skill-runs.json'),...measured];
const sum=(rows,get)=>rows.reduce((n,r)=>n+Number(get(r)),0);
const has=(r,phase)=>r.events.some(e=>e.stage===phase);
const lines=[
  '# Test-first coding experiment','',
  'Each of ten OpenRouter models received one tool-enabled creation pass per app. The TDD run used spud-s27 with the neutral starter, skills off, 24 turns, 48 tool calls and a 766-second session ceiling. Independent grading ran afterward in Docker. Timing excludes private grading. The earlier comparison groups used different revisions and provider conditions. These are single observations, with no paired random seeds.','',
  '| Task | Strategy | Checks | Submissions | Perfect | Deadlines | Provider errors | Mean seconds | Reported USD |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|'
];
for(const app of ['dating','kiosk']){
  for(const mode of ['Neutral','Skills','TDD']){
    const rows=history.filter(r=>r.app===app&&r.mode===mode);
    lines.push('| '+[app,mode,sum(rows,r=>r.score)+'/90',sum(rows,r=>r.score!=null),
      sum(rows,r=>r.score===9),sum(rows,r=>r.stopReason==='deadline'),sum(rows,r=>!!r.providerError),
      (sum(rows,r=>r.elapsedMs)/10000).toFixed(1),sum(rows,r=>r.cost).toFixed(5)].join(' | ')+' |');
  }
}
lines.push('','Missing submissions earn zero points. A dash means there was no qualifying implementation submission. A numeric zero means the submitted code passed no independent checks. The kiosk grader exercises storage only. Provider costs can exclude interrupted calls.','',
  '| Model | Dating /9 | Seconds | Stop | Kiosk /9 | Seconds | Stop |','|---|---:|---:|---|---:|---:|---|');
for(const {model} of measured.slice(0,10)){
  const values=measured.filter(r=>r.model===model).flatMap(r=>[r.score??'—',(r.elapsedMs/1000).toFixed(1),r.stopReason]);
  lines.push('| '+[model,...values].join(' | ')+' |');
}
lines.push('','## How far the model got','',
  'Entering green means the harness recognized a failing assertion. Reaching refactor means the current public checks passed after an edit. Neither guarantees a working submission. Setup means a dependency or module needed attention. A run can visit several phases. Blocked edits count individual rejected write calls. Other columns count runs.','',
  '| Task | Setup | Entered green | Reached refactor | Blocked edits | Restored | Stalled | Turn limit |',
  '|---|---:|---:|---:|---:|---:|---:|---:|');
for(const app of ['dating','kiosk']){
  const rows=measured.filter(r=>r.app===app);
  lines.push('| '+[app,...['setup','green','refactor'].map(p=>sum(rows,r=>has(r,p))),
    sum(rows,r=>r.events.filter(e=>e.issue==='Workflow blocked edit').length),sum(rows,r=>r.restored),sum(rows,r=>r.stopReason==='stalled'),sum(rows,r=>r.stopReason==='turn_budget')].join(' | ')+' |');
}
lines.push('','## What to try next','',
  'Keep Guided checks as the default. The test-first experiment rejected implementation edits before the model had a demonstrably failing assertion. A missing dependency or a bad fixture could consume most of the turn budget. Compare this strict policy with a suggestion plus a retrievable draft of a blocked edit. Measure how many turns it takes to make the first lasting change and how often a later test repair forces the same behavior through another cycle.','',
  'Qwen3.5 9B passed all dating transcripts despite a stalled session. After revising its own test, the harness asked for another failing assertion on code that already passed. Granite 4.2 8B hit the same problem on the kiosk. The revised harness now checks corrected tests against the earlier implementation in an isolated copy. Both traces passed this replay check. No model rerun is included for that change.','',
  '## Reproduction','',
  'Run the following at spud-s27 outside CI with Docker and the benchmark credential available. Unset SPUD_TEACH. Use the export script from spud-s28 with the two private output directories in order. The export verifies starter contents against the measured tag.','',
  '    node bench/router.js --tdd --all',
  '    node bench/router.js --kiosk --tdd --all',
  '    node scripts/tdd-results.cjs DATING_DIRECTORY KIOSK_DIRECTORY','',
  'The later diagnostic changes are outside this measurement. [Kiosk trace review](../../docs/kiosk-review.md) explains the historical skills runs.','');
fs.writeFileSync('bench/results/spud-s28.md',lines.join('\n'));
fs.writeFileSync('ui/tdd-runs.json',JSON.stringify(measured)+'\n');
