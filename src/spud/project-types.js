'use strict';
const Applets=require('../../ui/applets');
const catalog=require('./catalog');
const present=name=>require('node:fs').existsSync(require('node:path').resolve(__dirname,'../../node_modules',name,'package.json'));
const extras={python:present('pyodide'),wasm:false,bash:present('just-bash'),bench:present('playwright-core')};
const fullInstall='Stop SpudCode and run make web or npm run web for the full install.';
const titles={sandbox:'Docker · Linux',browser:'In browser',workspace:'Edit only',conversation:'Conversation only'};
const applets=[
  ['site','Interactive website','HTML, CSS, JavaScript','Build a complete website with DOM events and styling. Preview it at desktop and phone widths.','Page load and script errors','website'],
  ['site','Modular website','HTML, CSS, JavaScript','Build an offline application with ES modules and nested source folders.','Page startup and saved interaction checks','modular'],
  ['web','JavaScript function','JavaScript','Turn JSON input into a result in a browser worker. Includes a simple input page.','Input and expected result pairs'],
  ['markdown','Markdown document','Markdown','Prepare a guide with required sections and links.','Heading hierarchy and required content'],
  ['schema','JSON Schema','JSON','Define a schema using valid and invalid examples.','Expected validity for each value'],
  ['lua','Lua function','Lua','Run a Lua function in an offline browser worker.','Expected results'],
  ['sql','SQLite report','SQL','Run SQL on a fresh in-memory database for each example.','Expected rows and columns'],
  ['typescript','TypeScript function','TypeScript','Type-check and run a function in a browser worker.','Compiler diagnostics and expected results'],
  ['python','Python applet','Python','Run a Python function with Pyodide. Accept JSON input and return a JSON value.','Input and expected result pairs'],
  ['wasm','WebAssembly function','WebAssembly','Write WAT that receives three 32-bit integers and returns one integer.','Integer examples'],
  ['site','Interactive form','HTML, CSS, JavaScript','Start with labeled inputs and a live result. Change fields, calculations and styling.','Page load and script errors','form'],
  ['site','Data Applet','HTML, CSS, JavaScript','Import Excel or CSV, transform rows, build charts and download reports offline.','Page startup and spreadsheet library','data'],
  ['docker','Python function','Python','Build a Python function with JSON input and output in a disposable Linux container.','Input and expected result pairs']
];
const descriptions={
  'python-cli':'Build a command-line utility that accepts arguments or standard input.',
  browser:'Build a website with separate ES modules and automated Node tests.',
  flask:'Create a Python web service with routes and HTTP request tests.',
  hono:'Build a JavaScript API and test its responses without a live server.',
  sinatra:'Build a Ruby web service and exercise its HTTP routes.',
  bash:'Automate a command-line task with a Bash script and reusable functions.',
  powershell:'Build PowerShell functions and test their behavior with Pester.',
  sqlite:'Write SQL queries and compare report rows with expected results.'
};
function templateId({target,task}){
  if(target==='site'&&task==='modular')return 'applet-modular';
  return target==='site'&&task==='data'?'applet-data':target==='site'&&task==='form'?'applet-form':'applet-'+target;
}
function list(mode){
  const docker=mode==='sandbox';
  const available=env=>env!=='sandbox'||docker;
  const items=applets.map(([target,title,language,description,checks,task])=>{
    const env=target==='docker'?'sandbox':'browser';
    const examples=target==='wasm'?[[[1,2,3],6]]:[[2,4]];
    const spec=target==='markdown'?{prompt:'Write a guide with a Getting started section.',examples:[[{headings:['Getting started']},[]]]}:
      target==='schema'?{prompt:'Accept only positive integers.',examples:[[1,true],[0,false],[1.5,false]]}:
      target==='sql'?{prompt:'Return the total sales amount as total.',examples:[[{schema:'CREATE TABLE sales(id INTEGER, amount INTEGER);',seed:'INSERT INTO sales VALUES (1,5),(2,8);'},[{total:13}]]]}:task?undefined:{prompt:target==='wasm'?'Add three integers.':'Double the supplied number.',examples};
    const app=Applets.create(task||'custom',target,undefined,spec);
    return {id:templateId({target,task}),title,language,description,checks,env,target,task,spec,
      guide:({
        modular:'Start with a working counter. Split your app across up to 128 local files. Set interaction checks and request limits under Project → Agent execution.',
        data:'Start with file upload, a preview table and CSV and Excel downloads. Describe the columns and calculations. Your files stay in the browser.',
        form:'Adapt a working quantity and price example into a quote, order form or calculator. Edit the HTML fields and JavaScript together.',
        site:'Create interactive pages, dashboards or games. Write your own interface and event handlers. Preview the website at multiple screen widths.',
        web:'Give the app JSON input and display a computed result. Choose Interactive website for direct access to page elements.',
        schema:'Use valid and invalid examples. Edit schema.json in the browser.',
        markdown:'Edit guide.md. Specify required headings, links and contains as lists. Use [] for a clean result.',
        lua:'Write main(data) in app.lua. Lua arrays start at 1. Only pure libraries are available.',
        sql:'Edit report.sql. Supply schema and seed as input fields and an array of expected rows.',
        typescript:'Edit app.ts. Type errors include line numbers. Export standalone HTML to run the compiled JavaScript.',
        python:'Use Python for calculations or to transform data. The first run loads Pyodide. Standard library modules are available.',
        wasm:'Try low-level numeric functions. The browser compiles WebAssembly text locally and runs your examples.',
        docker:'Test Python calculations in a clean Linux container. Choose Python applet to run a similar task without Docker.'
      })[['data','form','modular'].includes(task)?task:target],files:app.project.snapshot(),export:['web','site'].includes(target)?'Standalone HTML or source ZIP':'Source ZIP',
      bash:extras.bash,tools:(target==='site'?'File editing, startup checks':'File editing, example checks')+(extras.bash?', optional Bash':'')};
  });
  for(const t of catalog.catalog)items.push({...t,title:t.id==='browser'?'Website with ES modules':t.title,language:({javascript:'JavaScript',python:'Python',ruby:'Ruby',powershell:'PowerShell',sqlite:'SQL',bash:'Bash'})[t.stack]||t.stack,
    description:descriptions[t.id],env:'sandbox',editable:true,checks:t.command||'Compare SQL rows',files:catalog.filesFor(t.id),
    tools:'File editing, command tools and test gates',export:t.id==='browser'?'Standalone HTML or source ZIP':'Source ZIP'});
  items.push({id:'session',title:'Session Project',env:'conversation',language:'Text',description:'Discuss ideas or plan work without file or command tools.',files:{},checks:'None',tools:'Conversation only',export:'Session report'});
  return items.map(t=>({...t,available:available(t.env)&&extras[t.target]!==false,install:extras[t.target]===false?fullInstall:undefined,environment:titles[t.env]}));
}
function runtime(target,task,spec,shell='tools'){
  if(!Object.hasOwn(Applets.templates,target)||!['tools','bash','probes','ui','vision'].includes(shell)||
    target==='docker'&&shell==='probes'||['ui','vision'].includes(shell)&&target!=='page')throw Error('Unsupported browser or function tool selection');
  Applets.create(task,target,undefined,spec);
  return {target,task,spec,shell};
}
function execution(mode,p){
  if(p.runtime&&p.runtime.target!=='docker')return 'browser';
  if(p.environment==='edit'||p.options?.editOnly)return 'workspace';
  return mode;
}
async function prepare(mode,p,shell){
  const env=execution(mode,p);
  if(!p.runtime)return require('./tools').toolbox({mode:env,template:p.template,stack:p.stack,shell});
  const r=runtime(p.runtime.target,p.runtime.task,p.runtime.spec,p.runtime.shell);
  // Allow old WAT snapshots to load for source recovery, without a compiler.
  if(r.target!=='wasm'&&extras[r.target]===false||!extras.bash&&['bash','probes'].includes(r.shell))throw Error(fullInstall);
  const app=Applets.create(r.task,r.target,undefined,r.spec);
  const execute=async()=>{throw Error('Execution requires the browser workspace')};
  return bind(app,r,execute,env);
}
function bind(app,r,execute,env){
  const tools=Applets.toolbox(app,execute,['bash','probes'].includes(r.shell),r.shell==='probes',{agentScripts:env==='browser'&&'js',inspect:['ui','vision'].includes(r.shell),vision:r.shell==='vision'});
  if(env==='workspace'){
    tools.scriptSchemas=[];
    tools.debugTools=[];
    tools.agentBrief=app.signature+' Edit only. Execution unavailable.';
    tools.schemas=tools.schemas.filter(s=>!['bash','run_tests'].includes(s.function.name));
    const run=tools.execute;
    tools.execute=(name,...args)=>{
      if(!tools.schemas.some(s=>s.function.name===name))throw Error('Edit only');
      return run(name,...args);
    };
    tools.brief=app.signature+' Edit only. No execution or checks available.';
  }
  // The session, undo stack and autosave all share this file tree. Rebind
  // only the prompt and test closures when a function's examples change.
  if(r.task==='custom')tools.withSpec=spec=>{
    const next=Applets.create('custom',r.target,undefined,spec);
    return bind({...next,project:app.project},{...r,spec},execute,env);
  };
  return {...tools,runtime:r,shell:r.shell};
}
function functionWorkflow(value='guided'){
  if(!['guided','investigate','agent','agent-scripts'].includes(value))throw Error('Choose a supported function workflow.');
  return value;
}
function creation(input,mode){
  const t=list(mode).find(t=>t.id===input.id);
  if(!t)throw Error('Choose a project template');
  if(t.install)throw Error(t.install);
  const env=input.environment||(!t.available&&t.editable?'workspace':t.env);
  if(!(env===t.env&&t.available||env==='workspace'&&t.editable))throw Error('This project environment is unavailable');
  const p={template:t.id,environment:{workspace:'edit',sandbox:'docker',browser:'browser',conversation:'conversation'}[env],options:{editOnly:env==='workspace'}};
  if(env==='browser'&&input.workflow?.startsWith('guided:')){
    const method=input.workflow.slice(7);
    if(!require('./web-methods').choices.some(([id])=>id===method))throw Error('Unknown guided workflow.');
    p.options.browser={method};
    input={...input,workflow:'guided'};
  }
  if(t.spec)p.options.workflow=functionWorkflow(input.workflow);
  else if(env!=='conversation'&&input.workflow&&input.workflow!=='guided')p.options.workflow=input.workflow;
  if(t.target)p.runtime=runtime(t.target,t.task||input.task||'custom',t.task?undefined:input.spec||t.spec,input.shell||(t.target==='page'?'ui':'tools'));
  return p;
}
module.exports={functionWorkflow,extras,fullInstall,templateId,list,creation,prepare,execution,runtime};
