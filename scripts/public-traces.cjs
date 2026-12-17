'use strict';
// Local, explicit redaction step. Never run against the project library or in Pages CI.
const fs=require('node:fs'),path=require('node:path');
const results=require('../bench/results/spud-s9.json');
const names=new Set(['submit','run_gate','apply_diff','run','run_tests','write_file','patch','bash','list_files','search','read_file','memory_load','memory_remember','use_skill']);
const files=new Set(['main.py','app.py','tests/test_cli.py','src/main.mjs','src/app.mjs','src/store.mjs','test/app.test.mjs','game.py','index.html','app.mjs','store.mjs','store.test.mjs']);
const kinds=new Set(['usage','warning','tool','stage','stop','restore','error','turn_summary']);
function redact(events){
  const start=events[0].at;
  return events.filter(e=>kinds.has(e.kind)).map(e=>{
    const safe={kind:e.kind,at:e.at-start};
    if(e.kind==='turn_summary'){
      for(const k of ['turn','native','extracted','dispatched','rejected','edits','requested','distinct','skipped','reused',
        'passedAssertions','failedAssertions','inconclusiveAssertions'])
        if(Number.isSafeInteger(e[k])&&e[k]>=0)safe[k]=e[k];
      for(const k of ['passed','retry'])if(typeof e[k]==='boolean')safe[k]=e[k];
      if(names.has(e.mentioned))safe.mentioned=e.mentioned;
      if(['missing','type','invalid','unknown','conflict'].includes(e.validation))safe.validation=e.validation;
      if(['repeat_call','empty_tool_name','hallucinated_tool','empty_response'].includes(e.intercepted))safe.intercepted=e.intercepted;
      if(['layout','scaffold','syntax','tests','smoke','tdd','unit','examples','stability'].includes(e.gate))safe.gate=e.gate;
    }
    if(e.kind==='tool'){
      if(['passed','failed','inconclusive'].includes(e.assertion?.state))safe.assertion={state:e.assertion.state};
      if(['passed','failed','inconsistent','inconclusive'].includes(e.stability?.state))safe.stability={state:e.stability.state};
      if(Number.isSafeInteger(e.assertionId)&&e.assertionId>0)safe.assertionId=e.assertionId;
      if(['layout','syntax','tests','examples','stability'].includes(e.gate))safe.gate=e.gate;
      safe.name=names.has(e.name)?e.name:'other';
      safe.target=files.has(e.target)?e.target:'';
      safe.ok=!!e.ok;safe.changed=!!e.changed;
      if(Number.isInteger(e.ms))safe.ms=e.ms;
      if(!e.ok)safe.issue=['write_file','patch','apply_diff'].includes(e.name)&&/^TDD /.test(e.text)?'Workflow blocked edit':/^Missing string content/.test(e.text)?'Missing file content':/old_str not found/.test(e.text)?'Missing patch anchor':
        /ReferenceError/.test(e.text)?'ReferenceError':/SyntaxError/.test(e.text)?'SyntaxError':
        /not found|No such file/.test(e.text)?'Missing file or command':'Tool failed';
    }
    if(e.kind==='warning'&&/^Intercepted empty_response\b/.test(e.text))safe.code='empty_response';
    if(e.kind==='usage'){
      for(const k of ['turn','input','output'])if(Number.isSafeInteger(e[k]))safe[k]=e[k];
    }
    if(e.kind==='stage'&&['red','setup','green','refactor','work','recover','verify','layout','syntax','tests','deliver','handoff'].includes(e.stage))safe.stage=e.stage;
    return safe;
  });
}
function compile(dirs){
  const rows=[];
  for(const [i,group] of ['baseline','kiosk','dating'].entries()){
    for(const entry of results[group]){
      const {model,elapsedMs,score,stop,tools,tests,caughtBroken,cost,passed}=entry;
      const r=JSON.parse(fs.readFileSync(path.join(dirs[i],model.replace('/','-')+'.json'),'utf8'));
      if(r.model!==model||r.elapsedMs!==elapsedMs||r.score!==score)throw Error('Mismatched recorded run');
      rows.push({id:group+'-'+rows.length,model,app:group==='dating'?'dating':'kiosk',mode:group==='baseline'?'baseline':'guided',
        status:'recorded',score,elapsedMs,stopReason:stop,toolCalls:tools,tests,caughtBroken,cost,passed,events:redact(r.events)});
    }
  }
  return rows;
}
if(require.main===module)fs.writeFileSync('ui/runs.json',JSON.stringify(compile(process.argv.slice(2)))+'\n');
module.exports={redact};
