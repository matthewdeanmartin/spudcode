'use strict';
// Shared by the installed viewer and server. Only recognized layouts get a runner.
const Artifact=(()=>{
  const templates={
    browser:['Website','index.html','browser','javascript'],
    'python-cli':['Python CLI','main.py','cli','python'],
    flask:['Flask','app/__init__.py','http','python'],
    hono:['Hono','src/index.mjs','http','javascript'],
    sinatra:['Sinatra','app.rb','http','ruby'],
    bash:['Bash','bin/main.sh','cli','bash'],
    powershell:['PowerShell','src/Invoke-Task.ps1','cli','powershell'],
    sqlite:['SQLite report','queries/report.sql','cli','sqlite']
  };
  const applets={markdown:['Markdown','guide.md'],schema:['JSON Schema','schema.json'],lua:['Lua function','app.lua'],sql:['SQLite report','report.sql'],typescript:['TypeScript function','app.ts'],web:['Browser JavaScript','app.js'],page:['Meeting form','app.js'],
    python:['Browser Python · Pyodide','app.py'],wasm:['WebAssembly · WAT','app.wat'],docker:['Docker Python','app.py']};
  function describe(a){
    const files=a.files||{};
    const has=p=>Object.hasOwn(files,p);
    if(Object.hasOwn(applets,a.target)&&a.task){
      const [title,entry]=applets[a.target];
      if(has(entry))return {title,entry,kind:a.target==='docker'?'function':'applet',stack:a.target==='docker'?'python':undefined};
    }
    const id=Object.hasOwn(templates,a.template)?a.template:has('index.html')?'browser':has('main.py')?'python-cli':undefined;
    if(id){
      const [title,entry,kind,stack]=templates[id];
      if(has(entry))return {title:a.task==='data'?'Data Applet':title,entry,kind,stack,id};
    }
    for(const entry of ['game.py','app.py','main.js','main.mjs','main.rb','main.sh','main.ps1']){
      if(!has(entry))continue;
      const stack={py:'python',js:'javascript',mjs:'javascript',rb:'ruby',sh:'bash',ps1:'powershell'}[entry.split('.').pop()];
      return {title:entry,entry,kind:'cli',stack};
    }
    const entry=Object.keys(files)[0];
    return {title:'Source files',entry,kind:'source',stack:a.stack};
  }
  function benchmarkSpec(r){
    const spec=r.checkpoint?.runtime?.spec||r.spec;
    if(spec?.examples?.length)return spec;
    const example=r.details?.checks?.find(c=>c.name==='Public example'&&Object.hasOwn(c,'input')&&Object.hasOwn(c,'expected'));
    if(example)return {prompt:spec?.prompt||r.prompt||'Run the recorded example.',examples:[[example.input,example.expected]]};
    return spec;
  }
  function benchmark(r){
    if(!r||r.mode==='hunt'||r.mode==='shell'||r.status==='recorded'||r.status==='running')return;
    const files=Object.keys(r.files||{}).length?r.files:(r.details?.source?{'game.py':r.details.source}:null);
    if(!files||!Object.keys(files).length)return;
    const starter=!!r.initial&&Object.keys(files).length===Object.keys(r.initial).length&&Object.keys(files).every(k=>files[k]===r.initial[k]);
    return {files,starter,app:r.app,template:r.template,stack:r.stack,target:r.target,task:r.task,model:r.model,
      ...(r.task==='custom'?{spec:benchmarkSpec(r)}:{}),
      origin:'Benchmark submission',score:r.score,total:r.total||r.details?.checks?.length,cost:r.cost,id:r.id,at:r.started,execution:r.mode==='applet'&&r.target!=='docker'?'Browser':'Docker'};
  }
  function environment(mode,chat=false){
    return chat||mode==='draft'?'Conversation only':mode==='sandbox'?'Archived project':mode==='workspace'?'Edit only · Agent commands disabled':mode==='browser'?'In browser':'Environment unavailable';
  }
  return {describe,benchmark,benchmarkSpec,environment};
})();
if(typeof module!=='undefined')module.exports=Artifact;
