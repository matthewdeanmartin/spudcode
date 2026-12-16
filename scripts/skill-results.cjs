'use strict';
const fs=require('node:fs');
const {compile}=require('./template-results.cjs');
const before=require('../ui/template-runs.json').filter(r=>r.mode==='Neutral');
const after=compile(process.argv.slice(2),true);
const sum=(rows,f)=>rows.reduce((n,r)=>n+(f(r)||0),0);
const totals=rows=>[sum(rows,r=>r.score)+'/90',sum(rows,r=>r.score===9),sum(rows,r=>!r.testChanged),
  sum(rows,r=>r.providerError),sum(rows,r=>r.stopReason==='deadline'),sum(rows,r=>r.events.filter(e=>e.name==='use_skill').length),
  (sum(rows,r=>r.elapsedMs)/10000).toFixed(1),sum(rows,r=>r.cost).toFixed(5)].join(' | ');
const lines=[
  '# Compact template guidance','',
  'Each model attempted each task once with the neutral starter and a short project skill added to the system message. The comparison uses the earlier neutral runs from spud-s22. No second repair session. Results describe these samples only. Provider variability, sampling, elapsed time and intervening harness changes limit causal conclusions.',
  '',
  '| Task | Condition | Checks | Perfect | Starter test unchanged | Provider errors | Deadlines | Skill calls | Mean seconds | Reported USD |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|'
];
for(const app of ['dating','kiosk'])for(const rows of [before,after])
  lines.push('| '+app+' | '+rows[0].mode+' | '+totals(rows.filter(r=>r.app===app))+' |');
lines.push('','Missing submissions contribute zero. Times cover the agent session and exclude private grading. Kiosk scores measure storage behavior only. Skill calls count explicit tool uses, separate from the automatic guidance. Costs can omit interrupted requests.','',
  '| Model | Dating before → after | Kiosk before → after | Dating stop | Kiosk stop |','|---|---|---|---|---|');
for(const {model} of require('../bench/results/capability-v1.json')){
  const pair=after.filter(r=>r.model===model);
  lines.push('| '+[model,...pair.map(r=>(before.find(b=>b.model===model&&b.app===r.app).score??'—')+' → '+(r.score??'—')),
    ...pair.map(r=>r.stopReason+' · '+Math.round(r.elapsedMs/1000)+'s')].join(' | ')+' |');
}
lines.push('','## What happened with Granite','',
  'Granite wrote app.py around 342 seconds into the dating attempt. Later edits targeted the tests. At the deadline the harness restored an earlier snapshot containing only the app.py change. It scored 9/9 on the independent grader. The kiosk run also restored an earlier snapshot. Only src/store.mjs differed from the starter and it scored 6/9. Neither final submission changed the starter tests. The kiosk result says nothing about a working browser interface.',
  '',
  'The measured tag predates a reporting fix that preserves the starter-only label across restores. The scores above use the original graded submissions.');
lines.push('','## Reproduction','',
  'The original experiment used spud-s23-skills with SPUD_TEACH=1. In the current checkout run the following outside CI with Docker and OpenRouter configured. The export expects the two resulting private directories in that order.','',
  '    node bench/router.js --template --teach --all',
  '    node bench/router.js --kiosk --template --teach --all',
  '    node scripts/skill-results.cjs DATING_DIRECTORY KIOSK_DIRECTORY','');
fs.writeFileSync('bench/results/spud-s23.md',lines.join('\n'));
fs.writeFileSync('ui/skill-runs.json',JSON.stringify(after)+'\n');
