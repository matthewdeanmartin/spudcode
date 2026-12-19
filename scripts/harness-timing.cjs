'use strict';
// Replay saved snapshots under a shorter wall-clock budget, without inference.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {version}=require('../src/spud/revisions');
const {parse}=require('../src/spud/whole-files');
const {toolbox}=require('../src/spud/tools');
const {worker}=require('../containers/run');
const dating=require('../bench/check-dating');
const cap=180000;

function snapshot(r,limit){
  const versions=new Map([[version(r.initial),r.initial]]);
  let files=r.initial,response;
  for(const e of r.events){
    if(e.at-r.events[0].at>limit)break;
    if(e.kind==='response')response=e.message?.content;
    if(e.kind==='restore')files=versions.get(e.after);
    if(e.kind!=='change')continue;
    assert.equal(version(files),e.before);
    if(e.name==='whole-files'){
      files={...files,...parse(response,[...Object.keys(files),'src/store.mjs'])};
    }else{
      const save=r.events.find(t=>t.kind==='tool'&&t.id===e.id&&t.turn===e.turn&&t.changed);
      assert.equal(typeof save?.content,'string',r.model+' '+r.app+' '+e.id);
      files={...files,[e.target]:save.content};
    }
    assert.equal(version(files),e.after,r.model+' '+r.app+' '+e.seq);
    versions.set(e.after,files);
  }
  return files;
}
const workers={};
async function grade(r,files){
  if(version(files)===version(r.files))return r.score;
  const entry=r.app==='kiosk'?'src/store.mjs':'main.py';
  if(!files[entry]?.trim()||!Object.keys(files).some(n=>files[n]!==r.initial[n]&&!/^tests?\//.test(n)))return null;
  let result;
  if(r.app==='dating'){
    const source=files[entry];
    result=dating.gradeTranscripts(source,await worker(null,null,'play',{source,inputs:dating.inputs(),filename:entry,app:files['app.py']||''}));
  }else{
    const template=r.app==='kiosk'?'browser':'python-cli';
    workers[template]??=await toolbox({mode:'sandbox',template});
    const execute=workers[template].worker.execute;
    result=r.app==='kiosk'?await require('../bench/kiosk').grade(files,execute,true):await require('../bench/cli').grade(r.app,files,execute);
  }
  assert.equal(result.checks.length,9);
  return result.checks.filter(c=>c.passed).length;
}

function schedule(durations,n){
  const slots=Array(n).fill(0);
  for(const ms of durations)slots[slots.indexOf(Math.min(...slots))]+=ms;
  return Math.round(Math.max(...slots)/6000)/10;
}
async function measure(dir,dry=false){
  const rows=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(dir,f)))).sort((a,b)=>a.started-b.started);
  const times=rows.map(r=>r.elapsedMs);
  const result=[];
  for(const r of rows){
    const earlier=r.elapsedMs>cap?snapshot(r,cap):r.files;
    if(r.elapsedMs>cap)assert.equal(version(snapshot(r,Infinity)),version(r.files));
    if(dry)continue;
    const score=await grade(r,earlier);
    const requests=r.events.filter(e=>e.kind==='response');
    result.push([r.editingMode,r.model,r.app,r.score,score,r.elapsedMs,requests.length,requests.reduce((s,e)=>s+e.ms,0)]);
    if(r.elapsedMs>cap)console.log(r.model,r.app,r.score,'at 180s',score);
  }
  const total=xs=>xs.reduce((a,b)=>a+b,0);
  console.log(dir,rows.length,'worker and response minutes',total(times)/60000,total(result.map(r=>r[7]))/60000,
    '4/6/8 slots (minutes)',[4,6,8].map(n=>schedule(times,n)),'cap at 180s (minutes)',schedule(times.map(x=>Math.min(cap,x)),4),
    'full/capped points',total(result.map(r=>r[3])),total(result.map(r=>r[4])),'perfect after cap',result.filter(r=>r[4]===9).length);
  return result;
}
if(require.main===module)(async()=>{
  const [first,second]=process.argv.slice(2);
  const data=[['mode','model','app','score','score_at_180s','elapsed_ms','requests','response_ms'],...await measure(first),...await measure(second)];
  fs.writeFileSync(path.join(__dirname,'../bench/results/harness-timing.csv'),data.map(row=>row.join(',')).join('\n')+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
module.exports={measure,snapshot,schedule};

