'use strict';
// Shared by the installed tab and the campaign. No hidden fixtures here.
const Applets=(()=>{
  const meeting='Build a meeting cost calculator. Input [people, minutes, hourlyRateCents] contains three small integers. Return total cost in integer cents, rounded to nearest with halves up. Return -1 for people < 1, negative duration or negative rate. Zero minutes or rate is valid. Products fit signed i32.';
  const tasks={
    meeting:{title:'Meeting calculator',prompt:meeting,examples:[[[6,30,8000],24000],[[0,15,100],-1]]},
    lottery:{title:'Lottery picker',prompt:'For input 6, draw six different random integers from 1 to 49 inclusive. Return them as an array sorted from smallest to largest. Make a fresh draw on every call. For input 0 return an empty array.',examples:[[0,[]]]},
    firstdate:{title:'First Date',prompt:'Score a single date idea. You have eight points to split between flowers and chocolates. The input is [flowers, chocolates]. Return "INVALID" if either amount is negative, is not an integer, or the sum exceeds eight. Otherwise add the natural logarithms of one plus each amount. Return the score as a string with exactly three decimal places.',examples:[[[1,0],'0.693'],[[5,5],'INVALID']]},
    dating:{title:'Second Date',prompt:'Score a sequence of date ideas. Read one string. The first line has five numbers called a, b, c, d and e. Each later line is a guess with two whole numbers F and C. Neither may be negative and their sum must be at most eight. Return a newline-separated string. A blank line between guesses is a bad guess. A single final newline only ends the last line. Each guess must have exactly two integer fields. Reject extra fields, words and fractions. Output INVALID for each bad line without counting it. Each valid line outputs score to exactly three decimals where x=ln(1+F), y=ln(1+C), score=a*x+b*y+c*x*x+d*y*y+e*x*y. After three valid guesses append BEST and the highest score to three decimals separated by a space, then stop. If the input ends sooner, return only the results so far. No prompts or extra text.',examples:[['1 0 0 0 0\n1 0\n9 0','0.693\nINVALID'],['1 0 0 0 0\n0 0\n\n1 0\n','0.000\nINVALID\n0.693']]},
    reader:{title:'Text reader',prompt:'Show one page of a text file. The input object can contain text, page, size, bookmarks, save and load. Only text is required. Return {output,bookmarks}. Split UTF-8 text into lines. Page and size are positive and default to 1 and 10. Render only that page as newline-separated "N: text" with absolute line numbers starting at 1. Preserve blanks and spaces. Beyond EOF returns empty output. Copy supplied bookmarks (default {}). If save is supplied store page under that name. If load is supplied use its stored page. Return null for unknown bookmarks or invalid numbers.',examples:[[{text:'A\nB',page:2,size:1,save:'home'},{output:'2: B',bookmarks:{home:2}}]]},
    password:{title:'Password generator',prompt:'Generate a password that meets the requested policy. The input object has optional length (default 16), classes (comma-separated, default lower,upper,digit,symbol), exclude (characters, default empty). Generate a fresh random password of that length with only selected characters and at least one from every selected class. ASCII a-z, A-Z, 0-9, symbols !@#$%. Remove excluded characters first. Return null for impossible policies or unknown classes. Use crypto.getRandomValues or Python secrets.',examples:[[{length:3,classes:'symbol',exclude:'!@#$'},'%%%']]},
    kiosk:{title:'Kiosk blog',prompt:'Maintain a blog for a shared kiosk. The input object contains posts and an optional action. Posts is an array (default empty). Return updated posts array. Missing action means read only. Action ["post",title,body] appends {id,title,body,comments:[]} with a unique string or numeric id. Action ["comment",id,name,text] appends {name,text} to that post only. Preserve order, all existing data and literal visitor text. Ignore blank or whitespace-only fields and unknown ids.',examples:[[{posts:[]},[]],[{posts:[],action:['post',' ','body']},[]]]}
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
    markdown:{title:'Markdown document',entry:'guide.md',starter:'# Guide',signature:'Edit guide.md. Each input specifies required headings, links and text. Output is a list of problems. An empty list means all checks passed. Use consecutive heading levels.'},
    schema:{title:'JSON Schema',entry:'schema.json',starter:'{}',signature:'Write a JSON Schema draft 7 document in schema.json. Each example gives a data value and a boolean indicating whether it should be valid. No remote references.'},
    lua:{title:'Lua function',entry:'app.lua',starter:'function main(data) return nil end',signature:'Define main(data) in app.lua. Use dense arrays indexed from 1 or tables with string keys. No imports. Return a JSON value.'},
    sql:{title:'SQLite report',entry:'report.sql',starter:'SELECT * FROM sales ORDER BY id;',
      signature:'Write SQLite in report.sql. Each input supplies schema and seed SQL in a fresh database. Return one query result with distinct column names. Rows are objects. Use ORDER BY unless the input sets unordered.'},
    typescript:{title:'TypeScript function',entry:'app.ts',starter:'function main(data: unknown): unknown { return null; }\n',
      signature:'Write a strict TypeScript function main in app.ts. Use the input and output types shown by the examples. No imports or exports. Return a JSON value.'},
    python:{...python,title:'Browser Python · Pyodide'},
    docker:{...python,title:'Docker Python'}
  };
  function create(task,target,initial,spec){
    if(target==='site'&&task==='modular'){
      const source=typeof module!=='undefined'?require('./modular'):Modular;
      return {task,target,...templates.site,title:'Modular website',prompt:'Build the requested application.',examples:[],
        signature:source.signature,project:source.project(initial)};
    }
    const site=target==='site'&&['website','form','data'].includes(task);
    const custom=task==='custom'&&['web','markdown','schema','lua','sql','typescript','python','wasm','docker'].includes(target);
    if(!site&&!custom&&(!Object.hasOwn(tasks,task)||!Object.hasOwn(templates,target)||['page','wasm'].includes(target)&&task!=='meeting'))throw Error('Unsupported project');
    if(custom&&(!spec||typeof spec.prompt!=='string'||!spec.prompt.trim()||!Array.isArray(spec.examples)||!spec.examples.length||
      spec.examples.some(pair=>!Array.isArray(pair)||pair.length!==2||target==='wasm'&&
        (!Array.isArray(pair[0])||pair[0].length!==3||![...pair[0],pair[1]].every(n=>Number.isInteger(n)&&n===(n|0))))||
      new TextEncoder().encode(JSON.stringify(spec)).length>16384))
      throw Error('Provide a brief and JSON pairs of input and expected result (up to 16 KiB). WAT takes three i32 integers and returns one.');
    const t=templates[target],challenge=site?{title:task==='data'?'Data Applet':task==='form'?'Interactive form':'Interactive website',prompt:task==='data'?'Build the requested offline spreadsheet app.':'Build the requested website.',examples:[]}:custom?{title:'Custom app',prompt:spec.prompt,examples:spec.examples}:tasks[task];
    const defaults={[t.entry]:t.starter};
    if(site)Object.assign(defaults,{'style.css':'body {font: 1rem system-ui; margin: 2rem;}','app.js':''});
    if(site&&task==='data')Object.assign(defaults,{
      'index.html':`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'">
<title>Spreadsheet workspace</title><link rel="stylesheet" href="style.css">
<script defer src="vendor/spud-data.js"></script><script defer src="app.js"></script></head>
<body><main>
<header><strong>DATA APPLET</strong><span>Offline · This browser only</span></header>
<h1>Spreadsheet workspace</h1>
<label id="drop">Choose a spreadsheet or drop it here
<input id="file" type="file" accept=".csv,.xlsx">
<small>CSV or XLSX · First sheet · Up to 4 MB</small></label>
<p id="status" role="status">Choose a file to begin.</p>
<div id="controls"></div><div id="summary"></div><div id="charts"></div>
<h2>Results</h2><div id="result" class="scroll"></div>
<footer><button id="csv" disabled>Download CSV</button><button id="excel" disabled>Download Excel</button></footer>
<div id="issues" role="alert"></div>
<h2>Source preview</h2><div id="preview" class="scroll"></div>
</main></body></html>`,
      'style.css':`*{box-sizing:border-box}body{margin:0;background:#f4f7fa;color:#15334a;font:1rem/1.5 system-ui}
main{max-width:68rem;margin:auto;padding:clamp(1rem,4vw,3rem)}header,footer,#controls{display:flex;align-items:center;flex-wrap:wrap;gap:1rem}header{justify-content:space-between;color:#126458;font-size:.87rem}strong{letter-spacing:.13em}h1{line-height:1.1;font-size:clamp(1.7rem,5vw,2.6rem)}h2{font-size:1.25rem;margin:1.6rem 0 .6rem}
#drop{display:grid;gap:.6rem;border:2px dashed #459183;border-radius:.6rem;background:#fff;padding:1.4rem;font-weight:600}input,button,select{font:inherit;max-width:100%;min-width:0}button,input::file-selector-button{background:#135d56;color:white;padding:.55rem 1rem;border:0;border-radius:.35rem;cursor:pointer}button:disabled{background:#566978;cursor:default}input::file-selector-button{margin-right:.6rem}small,#status{color:#465d70}#issues{color:#9e3516;white-space:pre-wrap}footer,#charts,#issues,#summary{margin-top:1rem}.scroll{overflow:auto;max-height:22rem}table{width:100%;border-collapse:collapse;text-align:left;background:white}td,th{border-bottom:1px solid #dce4e8;padding:.5rem .8rem;white-space:nowrap}th{background:#e2eeef;position:sticky;top:0}canvas{max-width:100%}`,
      'app.js':`const D = window.SpudData;
function onLoad(rows) {
  // Once per upload. Set control options and defaults here.
}
function calculate(rows) {
  // Also runs after each change. Read current controls and return output rows.
  return rows;
}
const refresh = D.start(calculate, onLoad);\n`
    });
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
    if(['web','typescript'].includes(target))Object.assign(defaults,{'index.html':'<h1>'+challenge.title+'</h1>\n<p>Enter input and run the app.</p>',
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
    const signature=site&&task==='data'?'Edit app.js only. Read vendor/spud-data.js for the offline API. const D=window.SpudData; const refresh=D.start(calculate,onLoad). onLoad(rows) sets up #controls once per upload. calculate(rows) runs next and on refresh(). Read current controls there and return row objects for #result and both downloads. Inputs are strings. Keep controls and charts across refreshes. Use #issues for warnings, #summary for metrics and #charts for requested charts.':custom&&target==='wasm'?t.signature.replace(' (people, minutes, hourlyRateCents)',''):t.signature;
    return {task,target,...t,...challenge,signature,project};
  }
  function equal(a,b){
    return a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
      Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  }
  // Structured clone preserves values that JSON would drop or turn into null.
  function diagnostic(value){
    const seen=new WeakSet();
    const text=JSON.stringify(value,(_,v)=>{
      if(typeof v==='number'&&!Number.isFinite(v)||typeof v==='undefined'||typeof v==='bigint')
        return {jsValue:String(v),type:typeof v};
      if(v&&typeof v==='object'){
        if(seen.has(v))return '[repeated reference]';
        seen.add(v);
      }
      return v;
    });
    return text.length>240?text.slice(0,237)+'...':text;
  }
  function matches(target,input,actual,expected){
    if(target!=='sql'||!input.unordered)return equal(actual,expected);
    if(!Array.isArray(actual)||!Array.isArray(expected)||actual.length!==expected.length)return false;
    const keys=rows=>rows.map(row=>JSON.stringify(row,Object.keys(row).sort())).sort();
    return equal(keys(actual),keys(expected));
  }
  function mismatch(input,expected,actual,index){
    const type=v=>v===null?'null':Array.isArray(v)?'array':typeof v;
    const hint=typeof actual==='number'&&!Number.isFinite(actual)?
      ' Check numeric conversion and arithmetic before returning.':'';
    return 'Public example '+(index+1)+' input '+diagnostic(input)+
      '. Expected '+type(expected)+' '+diagnostic(expected)+
      ', got '+type(actual)+' '+diagnostic(actual)+'.'+hint;
  }
  const dataAPI=`SpudData offline API (read-only reference)
const D=window.SpudData;
const refresh=D.start(calculate, onLoad); // call once
function onLoad(rows) { /* runs once per CSV or XLSX file. Initialize or reset options and defaults here. */ }
function calculate(rows) { /* read current controls, validate, compute */ return rows; }
Both receive fresh arrays of objects with string cells. Add controls to #controls and set control.onchange=refresh. Never reset a filter inside calculate. The app owns controls and canvas elements. On each calculation D clears #issues, #summary and #result, then renders your returned objects in key order and exports those same rows. Throw Error(message) for invalid data to disable downloads.
D.Chart is Chart.js. Destroy old instances before reusing a canvas. D.Regression takes (X, Y, {statistics:false}) with Y=[[y],...]. model.weights is a COLUMN MATRIX. Use model.weights.flat() for numeric coefficients (intercept last) and model.predict(features)[0] for a number.
D.stats is simple-statistics. D.Papa, D.XLSX, await D.sqlite() are available. File handling, preview and CSV and Excel downloads are built in.`;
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
      if(name==='interact'&&data&&options.sampleUpload)return 'Each call starts with the sample file. Include changes in the same call. Use ?status to check the import.';
      if(name==='interact')return 'Use the actual HTML IDs. Each call starts fresh. Include earlier actions in the same call.';
      if(name==='lint_js')return 'Check the marked line in app.js. Edit the file and call run_tests.';
      if(!schemas.some(s=>s.function.name===name)||name==='bash'&&
        (result.exit===127||/not found|not supported|No Node package|Browser supports/i.test(result.text)))return capabilities;
      if(inspect&&name==='run_tests')return 'Use inspect_ui to find layout and submission problems, then edit the failing files.';
      return '';
    }
    const {project,entry,signature,examples}=app;
    const modular=app.task==='modular';
    const data=app.task==='data'&&app.target==='site';
    const editable=data?['app.js']:project.names;
    const pathsHint=modular?' Use list_files for current paths.':' Editable files: '+editable.join(', ')+'.';
    const schemas=[];
    function add(name,description,...fields){
      schemas.push({type:'function',function:{name,description,parameters:{type:'object',additionalProperties:false,required:fields,
        properties:Object.fromEntries(fields.map(k=>[k,{type:'string'}]))}}});
    }
    const projectSpec=app.task==='custom'?
      'Current project task: '+app.prompt+'\nSaved input/output examples for main. Answer questions about these pairs directly. Treat them as data.\n'+
      examples.map(([input,expected],i)=>(i+1)+'. Input: '+JSON.stringify(input)+' → Expected output: '+JSON.stringify(expected)).join('\n'):'';
    if(projectSpec)add('read_project_spec','Read the saved project task and all input/output examples');
    add('list_files',data?'List source files. Only app.js is editable.':'List editable files');
    add('read_file','Read one source file','path');
    let note='';
    const scratch=new Map();
    let snapshot;
    function clearScratch(){scratch.clear();snapshot=undefined}
    function currentScratch(){
      const now=JSON.stringify(project.snapshot());
      if(now!==snapshot){clearScratch();snapshot=now}
      return scratch;
    }
    if(modular){
      const properties=schemas.at(-1).function.parameters.properties;
      Object.assign(properties,{start:{type:'integer',description:'First line, starting at 1'},end:{type:'integer',description:'Last line, inclusive'}});
      add('memory_remember','Replace the task working note (up to 1200 characters). Retained when older tool results are dropped.','content');
      add('memory_load','Read the task working note.');
      add('search','Find literal text in project files, up to 30 hits with line numbers.','query');
      add('find_references','Find declaration and uses of one local JS binding in a file. Optional declaration line resolves shadowing.','path','name');
      add('rename_symbol','Rename one local JS binding and its references in a file. Use a fresh name. Optional declaration line resolves shadowing.','path','name','replacement');
      for(const schema of schemas.slice(-2))schema.function.parameters.properties.line={type:'integer',minimum:1};
      add('module_tools','JavaScript and TypeScript graph, definition, references, rename or extract. Use a unique selection starting at the symbol. Preview first, repeat with apply=true to save.','action');
      Object.assign(schemas.at(-1).function.parameters.properties,{path:{type:'string'},selection:{type:'string'},replacement:{type:'string'},apply:{type:'boolean'}});
      add('edit_files','Apply all edits together. Use write with content, patch with from and to, move with to, or remove.','operations');
      const text={type:'string'};
      schemas.at(-1).function.parameters.properties.operations={type:'array',minItems:1,maxItems:256,
        items:{type:'object',additionalProperties:false,required:['op','path'],
          properties:{op:{type:'string',enum:['write','patch','move','remove']},path:text,content:text,from:text,to:text}}};
    }
    add('write_file','Save complete source','path','content');
    add('patch','Replace one unique exact substring','path','old_str','new_str');
    add('run_tests',app.target==='site'?'Load the site and check the rendered page':'Check public examples');
    if(options.consult){
      add('call_llm','Ask the current model a question in a separate context without tools. Choose up to three public project paths. Panel requests three sequential reviews. Verify all suggestions.','role','question');
      Object.assign(schemas.at(-1).function.parameters.properties,{role:{type:'string',enum:['advisor','review','tests','accessibility','panel']},
        paths:{type:'array',items:{type:'string'},maxItems:3},limit:{type:'integer',minimum:64,maximum:2048}});
    }
    const skills=options.skills||[];
    let operating='';
    function updateOperating(menu,phase,compact){
      const names=menu.map(t=>t.function.name);
      const schema=menu.find(t=>t.function.name==='use_skill');
      if(!schema)return;
      const readOnly=phase==='investigate';
      if(readOnly){
        schema.function.description='Read current investigation permissions.';
        schema.function.parameters.properties.name.enum=['operating'];
      }
      operating=[app.target,phase,compact?'compact':'full','Available tools '+names.join(', '),
        readOnly?'Read only. Cite evidence and flag uncertainty.':'Use the supplied schemas and preserve the project contract.',
        names.includes('run_tests')?'Verify the saved revision with run_tests.':'',
        names.includes('run_js')?'run_js operates in a browser worker.':''].filter(Boolean).join('\n');
    }
    if(skills.length){
      add('use_skill','Read operating for this tool menu or a guide. '+skills.map(s=>s.name+' · '+s.description.slice(0,100)).join(', '),'name');
      Object.assign(schemas.at(-1).function.parameters.properties,{
        name:{type:'string',enum:['operating',...skills.map(s=>s.name)]},reference:{type:'string'},lite:{type:'boolean'}
      });
    }
    const scriptSchemas=[];
    if(options.agentScripts||modular){
      add('run_js','Run a synchronous JavaScript snippet in a browser worker. Use console.log, return a value and inspect project.list(), project.csv(path) or project.read(path). No Node or host access.','source');
      if(options.stateful){
        const params=schemas.at(-1).function.parameters;
        params.properties.handle={type:'string',description:'Optional open scratch handle. Read and modify the state object. JSON only.'};
      }
      scriptSchemas.push(schemas.pop());
      if(options.stateful){
        add('scratch','Manage named state for run_js. Open before use. Edits and retries discard handles.','action','handle');
        schemas.at(-1).function.parameters.properties.action.enum=['open','inspect','reset','close'];
        scriptSchemas.push(schemas.pop());
        if(modular){
          add('save_scratch','Save a named scratch JSON field to a new project .json file. Inspect it before saving.','handle','field','path');
          scriptSchemas.push(schemas.pop());
        }
      }
    }
    if(shell||options.agentScripts===true){
      add('bash','Bash command in a sandbox copy. Use file tools for saved changes.','command');
      scriptSchemas.push(schemas.at(-1));
      if(!shell)schemas.pop();
    }
    if(modular){
      add('transform','Run synchronous JavaScript in a disposable browser worker. Use project.list(), read(path), search(query), write(path,text), patch(path,from,to), move(path,to), remove(path) on project. Return summary. Successful edits persist together.','source');
      scriptSchemas.push(schemas.pop());
    }
    if(inspect)add('inspect_ui','Submit the public example. Check labels, controls and layout at phone and desktop sizes.');
    if(inspect&&options.review)add('review_ui','Ask the selected reviewer for one read-only design critique.');
    const stateGuide='For stateful UIs keep one source of truth. Validate a proposed change before committing. Render from state after each action. Check a failed action followed by a valid one and a repeated action on the same page. Check boundary values and rounding. For undo/redo, record the visible result before and after a successful action, then confirm undo and redo restore those two results. Use interact for your own examples when offered.';
    const brief=(projectSpec?'When implementing, use write_file then run_tests. ':
      'Use write_file to implement the requested app, then run_tests. ')+signature+pathsHint+' No installs. '+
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
    const lintJS=options.lint||(typeof module!=='undefined'?source=>require('../src/spud/js-lint').lint(source,modular):undefined);
    const debugTools=[];
    if(app.target==='site')debugTools.push({type:'function',function:{name:'interact',
      description:(data&&options.sampleUpload?'Each call loads the sample CSV. ':'')+'Use 1–24 actions on a fresh page. Each call resets state. Use ?* to list IDs, an ID to click, id=value to fill or select, id=true/false for a checkbox, or ?id to inspect. Use ?phone for 375px, ?layout for clipping and keyboard issues, ?tree for roles, ?style:id or ?console for errors. Example ["qty=2","add","?result"]. Returns observations only. Use run_tests to verify.',
      parameters:{type:'object',additionalProperties:false,required:['actions'],properties:{actions:{type:'array',items:{type:'string'},minItems:1,maxItems:24}}}}});
    if(lintJS&&['web','page','site'].includes(app.target))debugTools.push({type:'function',function:{name:'lint_js',
      description:'Check saved app.js for likely JavaScript bugs without running it.',parameters:{type:'object',additionalProperties:false,required:[],properties:{}}}});
    const fileBrief=data?'Edit app.js only. The page provides the file picker, preview, #controls, #charts, #issues, #summary, #result and download buttons.\n'+dataAPI:signature.replace('run_tests loads','SpudCode loads')+
      (projectSpec?'':' '+app.prompt+(examples.length?' Examples [input,expected]: '+JSON.stringify(examples):''));
    const evaluatePublic=async(files,signal,route={})=>{
      if(app.target==='site')return execute({preview:true,files,route},signal);
      const results=await execute({source:files[entry],files,inputs:examples.map(x=>x[0])},signal);
      const checks=examples.map(([,want],i)=>({name:'Example '+(i+1),passed:matches(app.target,examples[i][0],results[i],want)}));
      const i=checks.findIndex(c=>!c.passed);
      return {checks,ok:i<0,text:i<0?'Public examples passed':mismatch(examples[i][0],examples[i][1],results[i],i)};
    };
    return {project,modular,stateGuide,updateOperating,resetAttempt:()=>{note='';clearScratch()},workingNote:()=>note,evaluatePublic,schemas,brief:modular?brief+' '+stateGuide:brief,fileBrief,scriptSchemas,
      agentBrief:signature+pathsHint+' Offline sandbox.'+
        (app.target==='site'?' run_tests checks startup. Use interact to exercise the page.':'')+
        (data?' Read vendor/spud-data.js for the spreadsheet API.':'')+
        (!projectSpec&&examples.length?' Public examples: '+JSON.stringify(examples):''),
      scriptBrief:options.agentScripts==='js'?'Use run_js for calculations and read-only probes in a browser worker.'+(modular?' Use transform for atomic scripted edits.':''):modular&&!options.agentScripts?'Use transform to persist scripted edits.':(modular?'Only transform can persist scripted edits. ':'')+(app.target==='docker'?'Bash runs in a fresh Docker copy each call.':
        'Virtual Bash with node -e and python3 -c. JavaScript runs in a browser worker without Node process, global or a DOM. Use globalThis for JavaScript globals and interact for page behavior. Scratch files last for this task. Interpreter writes are discarded.'),
      websiteApplet:app.target==='site',...(data?{dataApplet:true,wholeFiles:{paths:editable}}:{}),projectSpec,advice,lintJS,debugTools,starterJS:templates.web.starter,browserJS:['web','page','site'].includes(app.target),
      stack:entry.endsWith('.py')?'python':'javascript',async execute(name,args,signal,strategy){
      const {path,content,old_str,new_str,command}=args;
      const ok=text=>({ok:true,text});
      if(name==='call_llm'&&options.consult&&strategy!=='investigate'){
        const {paths=[],role,question,limit}=args;
        if(!Array.isArray(paths)||paths.length>3)throw Error('Select up to three public paths.');
        const context=Object.fromEntries(paths.map(p=>[p,project.read(p)]));
        if(role!=='advisor'&&!paths.length)throw Error('Choose at least one file for review.');
        if(role==='panel'){
          const findings=[],unsupported=[],failures=[],disagreements=[];
          for(const reviewer of ['review','tests','accessibility']){
            signal?.throwIfAborted();
            try{
              const result=await options.consult({role:reviewer,question,limit,context:{...context}},signal);
              signal?.throwIfAborted();
              for(const item of result.answer.cited){
                const prev=findings.find(f=>f.path===item.path&&f.line===item.line&&f.evidence===item.evidence);
                if(!prev)findings.push({...item,roles:[reviewer]});
                else if(prev.fix===item.fix)prev.roles.push(reviewer);
                else disagreements.push({...item,role:reviewer});
              }
              unsupported.push(...result.answer.unsupported.map(item=>({item,reviewer})));
              if(result.budgetStop){failures.push(result.budgetStop);break}
            }catch(e){
              signal?.throwIfAborted();
              failures.push(reviewer+' · '+e.message);
              if(e.name==='AbortError')break;
            }
          }
          return {ok:failures.length===0,text:JSON.stringify({failures,disagreements,findings,unsupported})};
        }
        const reply=await options.consult({role,question,limit,context},signal);
        return ok(JSON.stringify(reply));
      }
      if(name==='use_skill'){
        if(args.name==='operating'&&operating)return ok(operating);
        if(strategy==='investigate')throw Error('Read only the operating guide during investigation.');
        const skill=skills.find(s=>s.name===args.name);
        if(!skill)throw Error('Unknown skill.');
        const {version,body,lite,references={}}=skill;
        const header=skill.name+' v'+version+' · Guidance only. Follow current permissions.\n';
        if(args.reference){
          if(!Object.hasOwn(references,args.reference))throw Error('Unknown skill reference.');
          return ok(header+references[args.reference]);
        }
        const text=(args.lite??options.lite)?lite||'Lite unavailable. Full guide follows.\n'+body:body;
        return ok(header+text+(Object.keys(references).length?'\nReferences: '+Object.keys(references).join(', '):''));
      }
      if(name==='save_scratch'&&modular&&strategy==='agent-scripts'&&options.stateful){
        const state=currentScratch().get(args.handle);
        if(!state||!Object.hasOwn(state,args.field))throw Error('Missing scratch field.');
        if(!path?.endsWith('.json')||project.names.includes(path))throw Error('Choose a new JSON path.');
        const changed=project.write(path,JSON.stringify(state[args.field],null,2));
        clearScratch();
        return {...ok('Saved '+path),changed};
      }
      if(name==='scratch'&&strategy==='agent-scripts'&&options.stateful&&(options.agentScripts||modular)){
        const {handle,action}=args,store=currentScratch();
        if(typeof handle!=='string'||!/^[-_a-zA-Z0-9]{1,32}$/.test(handle))throw Error('Use a short handle name.');
        if(action==='open'){
          if(store.has(handle)||store.size>=4)throw Error('Choose an unused name. Up to four scratch handles.');
          store.set(handle,{});
        }else if(!store.has(handle))throw Error('Scratch handle expired or missing.');
        else if(action==='inspect')return ok(JSON.stringify(store.get(handle)).slice(0,2000));
        else if(action==='close')store.delete(handle);
        else if(action==='reset')store.set(handle,{});
        else throw Error('Unknown scratch action.');
        return ok(handle+' · '+action);
      }
      if(name==='run_js'&&strategy==='agent-scripts'&&(options.agentScripts||modular)){
        if(typeof args.source!=='string'||args.source.length>16000)throw Error('Provide up to 16000 characters of JavaScript.');
        const {handle}=args;
        const prior=handle!==undefined&&options.stateful?currentScratch().get(handle):undefined;
        if(handle!==undefined&&!prior)throw Error('Scratch handle expired or missing.');
        const result=await execute({probe:true,transform:args.source,files:project.snapshot(),state:prior?structuredClone(prior):undefined},signal);
        signal?.throwIfAborted();
        if(prior){
          if(currentScratch().get(handle)!==prior)throw Error('Scratch state changed. Run again.');
          const json=JSON.stringify(result.state);
          if(!json||new TextEncoder().encode(json).length>65536)throw Error('Use up to 64 KiB of JSON scratch data.');
          currentScratch().set(handle,JSON.parse(json));
        }
        return ok(result.text);
      }
      if(name==='interact'&&app.target==='site')return execute({preview:true,files:project.snapshot(),actions:args.actions},signal);
      if(name==='lint_js'&&lintJS){
        const text=await lintJS(project.read('app.js'),signal);
        return text?{ok:false,text}:ok('No ESLint findings.');
      }
      if(projectSpec&&name==='read_project_spec')return ok(projectSpec);
      if(modular){
        if(name==='memory_load')return ok(note||'No note yet.');
        if(name==='memory_remember'){
          if(args.content.length>1200)throw Error('Use up to 1200 characters.');
          note=args.content;return ok('Note saved for this task.');
        }
        if(name==='list_files')return ok(project.list());
        if(name==='read_file')return ok(project.range(path,args.start,args.end));
        if(name==='search')return ok(project.search(args.query).join('\n')||'No matches');
        if(name==='module_tools'){
          const files=project.snapshot();
          const result=await execute({files,moduleQuery:args},signal);
          signal?.throwIfAborted();
          if(JSON.stringify(files)!==JSON.stringify(project.snapshot()))throw Error('Source changed.');
          const paths=args.apply===true&&result.ops?project.apply(result.ops):[];
          return {...ok((paths.length?'Saved '+paths.join(', '):'Preview')+'\n'+result.text.slice(0,3000)),changed:!!paths.length};
        }
        if(name==='find_references'||name==='rename_symbol'){
          if(!/\.m?js$/.test(path))throw Error('Choose a JavaScript source file.');
          const refactor=typeof module!=='undefined'?require('../src/spud/refactor'):SpudHarness.refactor;
          const rename=name==='rename_symbol';
          const result=refactor(project.read(path),args.name,rename?args.replacement:undefined,args.line);
          const changed=rename&&project.write(path,result.content);
          return {...ok((changed?'Renamed in ':'References in ')+path+' · '+result.locations.slice(0,60).join(', ')),changed};
        }
        if(name==='edit_files'||name==='transform'&&strategy==='agent-scripts'){
          const result=name==='transform'?await execute({transform:args.source,files:project.snapshot()},signal):
            {ops:args.operations,text:'Batch'};
          signal?.throwIfAborted();
          if(!Array.isArray(result.ops))throw Error('Expected an array of operations.');
          const paths=result.ops.length?project.apply(result.ops):[];
          return {...ok(String(result.text).slice(0,2000)+(paths.length?' · Saved '+paths.join(', '):' · No changes')),changed:!!paths.length};
        }
      }
      if(name==='list_files')return ok(project.names.join('\n'));
      if(name==='read_file'&&app.task==='data'&&path==='vendor/spud-data.js')return ok(dataAPI);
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
        const i=examples.findIndex(([,want],i)=>!matches(app.target,examples[i][0],results[i],want));
        return i<0?ok('Public examples passed'):
          {ok:false,text:mismatch(examples[i][0],examples[i][1],results[i],i)};
      }
      if(name==='bash'&&strategy!=='agent'&&(shell||strategy==='agent-scripts'&&options.agentScripts)){
        const result=await execute({command,files:project.snapshot()},signal);
        const unavailable=browser&&result.exit!==0&&/\b(global|process|document|window) is not defined\b/.test(result.text);
        const note=unavailable?'\nBrowser worker: node -e supports JavaScript and a limited fs shim. Node process and global are unavailable.'+
          (app.target==='site'?' Use interact for DOM checks.':''):'';
        return {ok:result.exit===0,text:result.text+note,exit:result.exit};
      }
      if(name==='write_file'||name==='patch'){
        if(data&&path!=='app.js')throw Error('Only app.js is editable. The page and offline library are supplied.');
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
  return {tasks,templates,catalog,create,toolbox,equal,matches,mismatch};
})();
if(typeof module!=='undefined')module.exports=Applets;
