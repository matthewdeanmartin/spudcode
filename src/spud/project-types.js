'use strict';
const Applets=require('../../ui/applets');
const catalog=require('./catalog');
const titles={sandbox:'Docker · Linux',browser:'In browser',workspace:'Edit only',conversation:'Conversation only'};
const applets=[
  ['site','Interactive website','HTML, CSS, JavaScript','Build a complete website with DOM events and styling. Preview it at desktop and phone widths.','Page load and script errors','website'],
  ['web','JavaScript function','JavaScript','Turn JSON input into a result in a browser worker. Includes a simple input page.','Input and expected result pairs'],
  ['python','Python applet','Python','Run a Python function with Pyodide. Accept JSON input and return a JSON value.','Input and expected result pairs'],
  ['wasm','WebAssembly function','WebAssembly','Write WAT that receives three 32-bit integers and returns one integer.','Integer examples'],
  ['page','Meeting calculator form','HTML, CSS, JavaScript','Design a form for people, duration and hourly rate. The browser connects the form to your calculation.','Examples and layout inspection','meeting'],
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
function list(mode){
  const docker=mode==='sandbox';
  const available=env=>env!=='sandbox'||docker;
  const items=applets.map(([target,title,language,description,checks,task])=>{
    const env=target==='docker'?'sandbox':'browser';
    const examples=target==='wasm'?[[[1,2,3],6]]:[[2,4]];
    const spec=task?undefined:{prompt:target==='wasm'?'Add three integers.':'Double the supplied number.',examples};
    const app=Applets.create(task||'custom',target,undefined,spec);
    return {id:'applet-'+target,title,language,description,checks,env,target,task,spec,
      guide:({
        site:'Create interactive pages, dashboards or games. Write your own interface and event handlers. Preview the website at multiple screen widths.',
        web:'Give the app JSON input and display a computed result. Choose Interactive website for direct access to page elements.',
        python:'Use Python for calculations or to transform data. The first run loads Pyodide. Standard library modules are available.',
        wasm:'Try low-level numeric functions. The browser compiles WebAssembly text locally and runs your examples.',
        page:'Build and style the calculator. SpudCode connects the form to your calculation and can check its layout.',
        docker:'Test Python calculations in a clean Linux container. Choose Python applet to run a similar task without Docker.'
      })[target],files:app.project.snapshot(),export:['web','page','site'].includes(target)?'Standalone HTML or source ZIP':'Source ZIP',
      tools:(target==='site'?'File editing, startup checks':'File editing, example checks')+(target==='page'?', UI inspection':'')+', optional Bash'};
  });
  for(const t of catalog.catalog)items.push({...t,title:t.id==='browser'?'Website with ES modules':t.title,language:({javascript:'JavaScript',python:'Python',ruby:'Ruby',powershell:'PowerShell',sqlite:'SQL',bash:'Bash'})[t.stack]||t.stack,
    description:descriptions[t.id],env:'sandbox',editable:true,checks:t.command||'Compare SQL rows',files:catalog.filesFor(t.id),
    tools:'File editing, command tools and test gates',export:t.id==='browser'?'Standalone HTML or source ZIP':'Source ZIP'});
  items.push({id:'session',title:'Session Project',env:'conversation',language:'Text',description:'Discuss ideas or plan work without file or command tools.',files:{},checks:'None',tools:'Conversation only',export:'Session report'});
  return items.map(t=>({...t,available:available(t.env),environment:titles[t.env]}));
}
function runtime(target,task,spec,shell='tools'){
  if(!applets.some(a=>a[0]===target)||!['tools','bash','probes','ui','vision'].includes(shell)||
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
  const app=Applets.create(r.task,r.target,undefined,r.spec);
  const docker=env==='sandbox'&&r.target==='docker';
  const execute=docker?await require('../../bench/applets').docker():async()=>{throw Error('Execution requires the browser workspace')};
  const tools=Applets.toolbox(app,execute,['bash','probes'].includes(r.shell),r.shell==='probes',{inspect:['ui','vision'].includes(r.shell),vision:r.shell==='vision'});
  if(env==='workspace'){
    tools.schemas=tools.schemas.filter(s=>!['bash','run_tests'].includes(s.function.name));
    const run=tools.execute;
    tools.execute=(name,...args)=>{
      if(!tools.schemas.some(s=>s.function.name===name))throw Error('Edit only');
      return run(name,...args);
    };
    tools.brief=app.signature+' Edit only. No execution or checks available.';
  }
  return {...tools,runtime:r,docker,shell:r.shell};
}
function creation(input,mode){
  const t=list(mode).find(t=>t.id===input.id);
  if(!t)throw Error('Choose a project template');
  const env=input.environment||(!t.available&&t.editable?'workspace':t.env);
  if(!(env===t.env&&t.available||env==='workspace'&&t.editable))throw Error('This project environment is unavailable');
  const p={template:t.id,environment:{workspace:'edit',sandbox:'docker',browser:'browser',conversation:'conversation'}[env],options:{editOnly:env==='workspace'}};
  if(t.target)p.runtime=runtime(t.target,t.task||input.task||'custom',t.task?undefined:input.spec||t.spec,input.shell||(t.target==='page'?'ui':'tools'));
  return p;
}
module.exports={list,creation,prepare,execution,runtime};
