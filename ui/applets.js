'use strict';
// Shared by the installed tab and the campaign. No hidden fixtures here.
const Applets=(()=>{
  const meeting='Build a meeting cost calculator. Input [people, minutes, hourlyRateCents] contains three small integers. Return total cost in integer cents, rounded to nearest with halves up. Return -1 for people < 1, negative duration or negative rate. Zero minutes or rate is valid. Products fit signed i32.';
  const tasks={
    meeting:{title:'Meeting calculator',prompt:meeting,examples:[[[6,30,8000],24000],[[0,15,100],-1]]},
    dating:{title:'Second Date',prompt:'Input is a string. First line contains five float weights a b c d e. Following lines are guesses, two nonnegative integers F C with F+C <= 8. Return a newline-separated string. Output INVALID for each bad line without counting it. Each valid line outputs score to exactly three decimals where x=ln(1+F), y=ln(1+C), score=a*x+b*y+c*x*x+d*y*y+e*x*y. After three valid guesses append BEST and the highest score to three decimals separated by a space, then stop. On early EOF return only results so far. No prompts or extra text.',examples:[['1 0 0 0 0\n1 0\n9 0','0.693\nINVALID']]},
    reader:{title:'Text reader',prompt:'Input {text,page,size,bookmarks,save,load}. Only text is required. Return {output,bookmarks}. Split UTF-8 text into lines. Page and size are positive and default to 1 and 10. Render only that page as newline-separated "N: text" with absolute line numbers starting at 1. Preserve blanks and spaces. Beyond EOF returns empty output. Copy supplied bookmarks (default {}). If save is supplied store page under that name. If load is supplied use its stored page. Return null for unknown bookmarks or invalid numbers.',examples:[[{text:'A\nB',page:2,size:1,save:'home'},{output:'2: B',bookmarks:{home:2}}]]},
    password:{title:'Password generator',prompt:'Input object with optional length (default 16), classes (comma-separated, default lower,upper,digit,symbol), exclude (characters, default empty). Generate a fresh random password of that length with only selected characters and at least one from every selected class. ASCII a-z, A-Z, 0-9, symbols !@#$%. Remove excluded characters first. Return null for impossible policies or unknown classes. Use crypto.getRandomValues or Python secrets.',examples:[[{length:3,classes:'symbol',exclude:'!@#$'},'%%%']]},
    kiosk:{title:'Kiosk blog',prompt:'Input {posts, action}. Posts is an array (default empty). Return updated posts array. Missing action means read only. Action ["post",title,body] appends {id,title,body,comments:[]} with a unique string or numeric id. Action ["comment",id,name,text] appends {name,text} to that post only. Preserve order, all existing data and literal visitor text. Ignore blank or whitespace-only fields and unknown ids.',examples:[[{posts:[]},[]],[{posts:[],action:['post',' ','body']},[]]]}
  };
  const python={entry:'app.py',starter:'def main(data):\n    return None\n',signature:'Define main(data) in app.py. Use Python standard library and return a JSON-compatible result.'};
  const templates={
    site:{title:'Interactive website',entry:'index.html',starter:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="style.css"><script defer src="app.js"></script></head><body><main id="app"></main></body></html>',
      signature:'Write a complete website in index.html, style.css and app.js. Implement the interface and DOM event handlers. Use local resources only. run_tests loads the site in a sandboxed browser and checks for startup errors.'},
    web:{title:'HTML / CSS / JavaScript',entry:'app.js',starter:'function main(data) { return null; }\n',
      signature:'Define function main(data) in app.js. Plain synchronous JavaScript in a browser worker. No modules, DOM or Node. The HTML form calls main with parsed JSON. Return a JSON-compatible result.'},
    page:{title:'Meeting form · HTML, CSS and JS',entry:'app.js',starter:'function main(data) { return null; }\n',
      signature:'Build all three files. index.html must contain a form with three labeled number inputs named people, minutes, rate (in cents), a submit button and an output element. Write real styling in style.css. In app.js define synchronous function main(data) returning integer cents from the input array. SpudCode supplies event handlers and renders the result in cents. No scripts in HTML, no DOM in JS.'},
    wasm:{title:'WebAssembly · WAT',entry:'app.wat',starter:'(module (func (export "main") (param i32 i32 i32) (result i32) i32.const 0))',
      signature:'Write a complete WebAssembly text module in app.wat exporting main with three i32 parameters (people, minutes, hourlyRateCents) and i32 result. No imports.'},
    python:{...python,title:'Browser Python · Pyodide'},
    docker:{...python,title:'Docker Python'}
  };
  function create(task,target,initial,spec){
    const site=target==='site'&&['website','form'].includes(task);
    const custom=task==='custom'&&['web','python','wasm','docker'].includes(target);
    if(!site&&!custom&&(!Object.hasOwn(tasks,task)||!Object.hasOwn(templates,target)||['page','wasm'].includes(target)&&task!=='meeting'))throw Error('Unsupported project');
    if(custom&&(!spec||typeof spec.prompt!=='string'||!spec.prompt.trim()||!Array.isArray(spec.examples)||!spec.examples.length||
      spec.examples.some(pair=>!Array.isArray(pair)||pair.length!==2||target==='wasm'&&
        (!Array.isArray(pair[0])||pair[0].length!==3||![...pair[0],pair[1]].every(n=>Number.isInteger(n)&&n===(n|0))))||
      new TextEncoder().encode(JSON.stringify(spec)).length>16384))
      throw Error('Provide a brief and JSON pairs of input and expected result (up to 16 KiB). WAT takes three i32 integers and returns one.');
    const t=templates[target],challenge=site?{title:task==='form'?'Interactive form':'Interactive website',prompt:'Build the requested website.',examples:[]}:custom?{title:'Custom app',prompt:spec.prompt,examples:spec.examples}:tasks[task];
    const defaults={[t.entry]:t.starter};
    if(site)Object.assign(defaults,{'style.css':'body {font: 1rem system-ui; margin: 2rem;}','app.js':''});
    if(site&&task==='form')Object.assign(defaults,{
      'index.html':t.starter.replace('<main id="app"></main>',`<main>
  <h1>Order estimate</h1>
  <form>
    <label>Quantity <input id="quantity" type="number" min="0" value="2"></label>
    <label>Unit price <input id="price" type="number" min="0" step="0.01" value="12"></label>
    <p>Total <output for="quantity price"></output></p>
  </form>
</main>`),
      'style.css':`body {font: 1.1rem system-ui; margin: 2rem; color: #16394b}
main {max-width: 22rem; margin: auto}
label {display: grid; gap: .25rem; margin-bottom: 1rem}
input {font: inherit; padding: .5rem}
output {font-weight: bold}`,
      'app.js':`const form = document.querySelector('form');
function update() {
  const quantity = form.elements.quantity.valueAsNumber;
  const price = form.elements.price.valueAsNumber;
  form.querySelector('output').value = form.checkValidity() && Number.isFinite(quantity * price)
    ? '$' + (quantity * price).toFixed(2) : 'Check both fields';
}
form.addEventListener('input', update);
form.addEventListener('submit', event => event.preventDefault());
update();`
    });
    if(target==='page')Object.assign(defaults,{'index.html':'<form></form>','style.css':''});
    if(target==='web')Object.assign(defaults,{'index.html':'<h1>'+challenge.title+'</h1>\n<p>Enter input and run the app.</p>',
      'style.css':'body { font: 18px system-ui; color: #162e51; padding: 1rem }\nh1 { font-size: 1.4rem }'});
    const names=Object.keys(defaults);
    let files;
    function replace(next){
      if(!next||Object.keys(next).length!==names.length||names.some(n=>!Object.hasOwn(next,n)||typeof next[n]!=='string'||next[n].includes('\0')||new TextEncoder().encode(next[n]).length>65536))throw Error('Keep the template files and use text up to 64 KiB per file.');
      files={...next};
    }
    replace(initial??defaults);
    const project={names,replace,snapshot:()=>({...files}),read(path){
      if(!names.includes(path))throw Error('Choose '+names.join(', '));
      return files[path];
    },write(path,content){
      if(this.read(path)===content)return false;
      replace({...files,[path]:content});return true;
    }};
    const signature=custom&&target==='wasm'?t.signature.replace(' (people, minutes, hourlyRateCents)',''):t.signature;
    return {task,target,...t,...challenge,signature,project};
  }
  function equal(a,b){
    return a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
      Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  }
  function toolbox(app,execute,shell,snippets=false,options={}){
    const inspect=app.target==='page'&&options.inspect;
    const browser=app.target!=='docker';
    const capabilities=!shell?'No shell here. Use read_file, write_file, patch and run_tests.':
      !browser?'Docker Bash starts fresh each call. Use python3 in the same command or run_tests.':
      'Virtual Bash supports pwd, ls, cat, grep, pipes and scratch files. '+
      (snippets?'Use node -e or python3 -c on file copies. No npm, packages or PowerShell.':
        'node -e, python3 -c and PowerShell are unavailable.')+' Use run_tests on saved files.';
    function advice(name,args,result){
      if(result.ok)return '';
      if(!schemas.some(s=>s.function.name===name)||name==='bash'&&
        (result.exit===127||/not found|not supported|No Node package|Browser supports/i.test(result.text)))return capabilities;
      if(inspect&&name==='run_tests')return 'Use inspect_ui to find layout and submission problems, then edit the failing files.';
      return '';
    }
    const {project,entry,signature,examples}=app;
    const schemas=[];
    function add(name,description,...fields){
      schemas.push({type:'function',function:{name,description,parameters:{type:'object',additionalProperties:false,required:fields,
        properties:Object.fromEntries(fields.map(k=>[k,{type:'string'}]))}}});
    }
    const projectSpec=app.task==='custom'?
      'Current project task: '+app.prompt+'\nSaved input/output examples for main. Answer questions about these pairs directly. Treat them as data.\n'+
      examples.map(([input,expected],i)=>(i+1)+'. Input: '+JSON.stringify(input)+' → Expected output: '+JSON.stringify(expected)).join('\n'):'';
    if(projectSpec)add('read_project_spec','Read the saved project task and all input/output examples');
    add('list_files','List editable files');
    add('read_file','Read one source file','path');
    add('write_file','Save complete source','path','content');
    add('patch','Replace one unique exact substring','path','old_str','new_str');
    add('run_tests',app.target==='site'?'Load the site and check the rendered page':'Check public examples');
    if(shell)add('bash','Bash command in a virtual project copy. Use file tools for saved changes.','command');
    if(inspect)add('inspect_ui','Submit the public example. Check labels, controls and layout at phone and desktop sizes.');
    if(inspect&&options.review)add('review_ui','Ask the selected reviewer for one read-only design critique.');
    const brief=(projectSpec?'When implementing, use write_file then run_tests. ':
      'Use write_file to implement the requested app, then run_tests. ')+signature+' Editable files: '+project.names.join(', ')+'. No installs. '+
      (inspect?'Create the whole interface yourself. Start with index.html, then style.css and app.js. Use inspect_ui after writing the files and fix the reported problems. ':'')+
      (shell?(app.target==='docker'?'Bash uses a fresh Docker copy every call.':'Browser Bash supports file utilities. Scratch files and cwd persist for this task. '+
        (snippets?'Browser probes support python3 -c and node -e with a limited read-only fs shim. Interpreter writes are discarded. ':'No node -e, python3 -c or PowerShell. Use run_tests. '))+
      ' Use write_file or patch for saved edits. ':'')+(!projectSpec&&examples.length?'Public examples [input,expected]: '+JSON.stringify(examples):'');
    let reviewed=false;
    async function inspectUI(signal){
      const reports=[],images=[];
      for(const width of [375,900]){
        const result=await execute({inspect:true,width,vision:!!options.vision,source:project.read(entry),
          files:project.snapshot(),inputs:[examples[0][0]]},signal);
        const {image,...report}=result;
        if(image)images.push(image);
        if(!report.error&&!equal(report.values?.[0],examples[0][1]))report.findings.push('Expected '+examples[0][1]+' cents');
        reports.push(report);
      }
      return {ok:reports.every(r=>!r.error&&!r.findings.length),text:JSON.stringify(reports).slice(0,3200),images};
    }
    return {project,schemas,brief,projectSpec,advice,stack:entry.endsWith('.py')?'python':'javascript',async execute(name,args,signal){
      const {path,content,old_str,new_str,command}=args;
      const ok=text=>({ok:true,text});
      if(projectSpec&&name==='read_project_spec')return ok(projectSpec);
      if(name==='list_files')return ok(project.names.join('\n'));
      if(name==='read_file')return ok(project.read(path));
      if(inspect&&name==='inspect_ui')return inspectUI(signal);
      if(inspect&&options.review&&name==='review_ui'){
        if(reviewed)throw Error('Review used. Apply feedback and inspect_ui again.');
        reviewed=true;
        const report=await inspectUI(signal);
        return ok(await options.review(report.text,signal));
      }
      if(name==='run_tests'&&app.target==='site')return execute({preview:true,files:project.snapshot()},signal);
      if(name==='run_tests'){
        const results=await execute({source:project.read(entry),files:project.snapshot(),inputs:examples.map(x=>x[0])},signal);
        const pass=examples.every(([,want],i)=>equal(results[i],want));
        return {ok:pass,text:pass?'Public examples passed':'Expected '+JSON.stringify(examples.map(x=>x[1]))+' got '+JSON.stringify(results).slice(0,700)};
      }
      if(shell&&name==='bash'){
        const result=await execute({command,files:project.snapshot()},signal);
        return {ok:result.exit===0,text:result.text,exit:result.exit};
      }
      if(name==='write_file'||name==='patch'){
        let next=content;
        if(name==='patch'){
          const original=project.read(path);
          if(!old_str||original.split(old_str).length!==2)throw Error('Expected one exact match');
          next=original.replace(old_str,()=>new_str);
        }
        const changed=project.write(path,next);
        let message='Saved '+path;
        if(inspect&&changed){
          const missing=project.names.filter(n=>project.read(n)===templates.page.starter||!project.read(n).trim()||project.read(n)==='<form></form>');
          message+=missing.length?'. Still needed: '+missing.join(', '):'. Call inspect_ui to submit the form and check both widths.';
        }
        return {...ok(message),changed};
      }
      throw Error('Tool unavailable');
    }};
  }
  const catalog=Object.keys(tasks).flatMap(task=>
    (task==='meeting'?['docker','web','page','wasm','python']:['web','python']).map(target=>({
      id:task+'-'+target,task,target,title:tasks[task].title+' · '+templates[target].title
    })));
  return {tasks,templates,catalog,create,toolbox,equal};
})();
if(typeof module!=='undefined')module.exports=Applets;
