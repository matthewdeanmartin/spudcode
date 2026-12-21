'use strict';
const granite=require('./granite.json');
const {attempts}=require('./server.cjs');
const pause=seconds=>({pause:seconds}),wait=selector=>({wait_for:selector}),js=js=>({js});
const click=click=>[ {click},pause(.72) ];
const button=text=>click('button:text-is("'+text+'")');
const nav=text=>click('nav a:text-is("'+text+'")');
const type=(into,text)=>({type:{into,text,delay_ms:35}});
const fill=(into,text)=>({fill:{into,text}});
const route=name=>js('location.hash='+JSON.stringify('#/'+name));
const select=(selector,value)=>[wait(selector),js(`(()=>{
  const s=document.querySelector(${JSON.stringify(selector)});
  s.scrollIntoView({block:"center"});s.focus();
  s.value=${JSON.stringify(value)};
  if(!s.value)throw Error("Unavailable option");
  s.dispatchEvent(new Event("change",{bubbles:true}));
})()`),pause(.9)];
const choose=(label,value)=>select('select[aria-label="'+label+'"]',value);
const project=(id,name='Workshop')=>[js(`(async()=>{
  await api('switch',${JSON.stringify({id,name})});
  await refreshContext();go('workspace');
})()`),wait('#task')];
const ask=text=>[type('#task',text),button('Send task'),wait('text=Ready for review. >> nth=0'),wait('button:text-is("Send task")'),pause(.8)];
const files=()=>button('Files and preview');
const preview=()=>[files(),button('Preview website'),wait('iframe[title="Website preview"]'),pause(.8)];
const site='applet-site',web='applet-web',cli='python-cli';
const frame='iframe[title="Website preview"] >> internal:control=enter-frame >> ';
const cloud=[button('Change model'),choose('Provider','openrouter'),button('Use model'),wait('.workspaceModel .modelProvider:text-is("OpenRouter")')];
const create=(title,name)=>[button('New project'),choose('Environment','browser'),click('.typeList button:has-text("'+title+'")'),
  type('#new-name',name),button('Create project'),wait('#task')];
const review=[click('button:text-is("Try a file review")'),button('Open sample'),button('Review'),button('Send task'),wait('text=Turn ended · answered >> nth=0')];
const openAttempt=i=>[route('bench/'+attempts[i]),click('.runActions a:text-is("Continue as project")'),wait('dialog input')];
const run=(input,result)=>[files(),fill('.artifactInput input',input),button('Run artifact'),wait('.artifactOutput:text-is("'+result+'")')];
const saveCopy=[fill('dialog input','Team costs'),button('Continue from files'),wait('#task')];
const stories=[];
function story(id,title,guide,steps,options={}){
  stories.push({id,title,guide,steps:steps.flat(Infinity),...options});
}
story('practice','Review a file with Eliza','On the public demo choose Try a file review and open the sample. Choose Review, send the suggested task and look for the file read. Eliza uses scripted replies. Reset samples under Settings → Privacy.',review,{demo:true});
story('startup','Open a workspace before choosing a model','Run make start in the checkout. When no local model is ready, review the provider choices. Use Choose later to open Projects and select Interactive form. You can preview the form without sending anything to a model.',[
  select('#service','llama'),wait('#gguf'),pause(1),select('#service','openrouter'),wait('#description:has-text("OPENROUTER_API_KEY")'),
  pause(1),button('Choose later'),click('.typeList button:has-text("Interactive form")'),wait('.typeDetail h2:text-is("Interactive form")')
],{initial:'#service:enabled'});
story('template','Choose a starter and its sandbox','In Projects choose New project and filter Environment to In browser. Select Interactive form, name it and preview the starter. Change the quantity from 2 to 3. At $12 per item the total should become $36.',[
  create('Interactive form','Order form'),preview(),fill(frame+'#quantity','3'),wait(frame+'output:text-is("$36.00")')
]);
story('ollama','Connect to Ollama','Start Ollama with a tool-capable model. In Settings → Providers check the Ollama preset and port, refresh models, choose a model and connect. The practice models here come from a simulated endpoint.',[
  nav('Settings'),button('Refresh models'),choose('Model','practice-b'),button('Connect provider'),wait('text=Provider connected.')
]);
story('tip','Build a tip calculator with Granite','Create an Interactive website. In Workspace choose Change model, select OpenRouter and confirm the model. Ask for a live 20% tip, then open Files and preview → Preview website. Change the bill from $50 to $80 and check for $16. This replays a reviewed Granite 4.2 8B file write. Connection and closing reply are simulated.',[
  create('Interactive website','Tip calculator'),cloud,ask(granite.prompt),preview(),wait(frame+'#tip-amount:text-is("$10.00")'),
  fill(frame+'#bill','80'),wait(frame+'#tip-amount:text-is("$16.00")')
]);
story('python','Double a number with Python','Start a Python applet. Ask for a function that doubles its input. In Files and preview enter 21 as JSON and run the artifact. Pyodide loads in the browser. Check for 42.',[
  project('applet-python','Double'),ask('Double the supplied number in app.py.'),run('21','42')
]);
story('wasm','Add three integers with WebAssembly','Start a WebAssembly function. Ask for an exported main function in WAT. Run it on [5,6,7] and check for 18. The three inputs and the output are 32-bit integers.',[
  project('applet-wasm','Add three'),ask('Add the three integers in app.wat.'),run('[5,6,7]','18')
]);
story('examples','Change examples and start a new session','Open Task & examples in a JavaScript function project. Add 7 as input and 14 as expected output. Select Investigate for new sessions, save and return to Workspace. Start a new session. The examples appear before your first message and the workflow now allows inspection without edits.',[
  project(web,'Double'),click('a:has-text("Task & examples")'),button('Add example'),
  fill('[aria-label="Input 2"]','7'),fill('[aria-label="Expected output 2"]','14'),
  select('.functionFields select','investigate'),button('Save task & examples'),wait('text=Saved. All sessions'),
  button('Open workspace'),click('.compose button:text-is("New session")'),type('dialog .usa-input','Review examples'),button('Create session'),
  wait('.taskSummary code:text-is("7 → 14")'),wait('select[aria-label="Workflow"] option[value="investigate"]:checked >> xpath=..')
]);
story('repair','Fix a failing JavaScript example','Start a JavaScript function with the default example. Run checks before editing. Ask for the missing implementation and rerun checks. The example 2 → 4 should now pass.',[
  project(web),button('Run checks'),wait('text=Expected'),pause(1),ask('Fix main so that 2 becomes 4 by doubling the input.'),button('Run checks'),wait('text=Public examples passed')
]);
story('edit','Edit a project file yourself','In Files and preview open app.js and choose Edit file. Replace the starter, save it and run the artifact. Check that the default input 2 produces 4.',[
  project(web),files(),click('.tree :text-is("app.js")'),button('Edit file'),fill('textarea','function main(data) { return data * 2 }'),button('Save edit'),wait('text=Saved to project'),button('Run artifact'),wait('.artifactOutput:text-is("4")')
]);
story('sessions','Keep two conversations in one project','Send a task, then start a new session called Testing. Open Manage sessions and transcripts and read the first conversation. Sessions share project files but have separate conversation histories.',[
  project(web),ask('Review the starter.'),click('.compose button:text-is("New session")'),type('dialog .usa-input','Testing'),button('Create session'),wait('.conversations select'),button('Manage sessions and transcripts'),click('dialog a:text-is("View transcript")'),wait('.sessionViewer article >> nth=0')
]);
story('instructions','Give a project its own conventions','Open the project name and choose Instructions. Save a rule for currency, then check its wording in the instruction preview. Other projects keep their own rules.',[
  project(site),click('.projectContext'),click('a:text-is("Instructions")'),type('.projectOptions textarea','Display prices with two decimal places.'),button('Save settings'),wait('text=Project settings saved.'),button('Preview instructions'),wait('pre:has-text("Display prices")'),{scroll:{to:'pre:has-text("Display prices")'}}
]);
story('switch','Change models in a session','In Workspace choose Change model, switch to OpenRouter and choose Use model. Check the external provider notice before sending another task. The existing conversation stays in the session.',[
  project(web),ask('Read the starter.'),cloud,ask('Suggest one extra test.'),wait('text=Suggest one extra test. >> nth=0')
]);
story('compare','Compare two recorded attempts','In public Benchmarks filter the run list to Neutral. Open one attempt and choose Compare greeting starter. Read the side-by-side table before assuming a change helped.',[
  nav('Benchmarks'),type('[aria-label="Filter runs"]','neutral'),click('.runItem >> nth=0'),button('Compare greeting starter'),wait('text=Compared with'),wait('table >> nth=0')
],{demo:true});
story('failure','Inspect a failed edit','In public Benchmarks select a Missing patch anchor event. Open the recording and read the event sequence. A patch needs the exact old text. Public recordings omit private model inputs.',[
  nav('Benchmarks'),click('button:has-text("Missing patch anchor") >> nth=0'),click('a:text-is("View recording")'),wait('.sessionViewer article >> nth=0')
],{demo:true});
story('xray','Find a tool call in X-ray','After a sample review, choose X-ray. Filter for model requests and search for read_file. Review prompts and tool arguments before sharing diagnostics.',[
  review,click('.sessionbar > button:text-is("X-ray")'),choose('Event type','request'),type('[aria-label="Search events"]','read_file'),wait('.xray .traceEvent >> nth=0')
],{demo:true});
story('continue','Continue a benchmark as a project','On a run with retained files choose Continue as project. Name a copy and continue from files. Ask for a 10% adjustment and run the original sample. The result changes from 24000 to 26400 cents. This is now a different task and the original grade stays unchanged.',[
  openAttempt(0),saveCopy,ask('Include a 10% surcharge.'),run('[6,30,8000]','26400')
],{seed:true});
story('candidates','Keep alternative solutions together','Continue one attempt into Team costs. On another attempt choose the same project as Destination and attach a candidate. Open an artifact from Saved candidates to inspect it without overwriting working files.',[
  openAttempt(0),saveCopy,openAttempt(1),select('dialog select','Team costs'),button('Attach candidate'),wait('text=Saved candidates'),click('a:text-is("Open artifact") >> nth=0'),wait('.artifactTools')
],{seed:true});
story('phone','Preview a form at phone width','Open an Interactive form in Files and preview. Preview the website, switch Width to Phone and confirm the total still updates. Check labels and spacing at narrow widths.',[
  project('applet-form'),preview(),select('.artifactTools select','375px'),fill(frame+'#quantity','4'),wait(frame+'output:text-is("$48.00")')
]);
story('challenge','Run a browser benchmark','In Benchmarks choose New Benchmark Run, Meeting calculator and the HTML / CSS / JavaScript function. Keep file tools, start the run and read the nine behavior checks. The model here is scripted to teach the workflow.',[
  nav('Benchmarks'),click('.newBenchmark'),choose('Challenge','meeting'),choose('Project type','meeting-web'),choose('Tools','tools'),button('Start benchmark'),wait('.inspect:has-text("finished")'),wait('.inspect:has-text("9/9")')
]);
story('docker','Run a Python command line project','Start Python command line in Docker. Open Files and preview, enter ["--help"] for Arguments and run the artifact. Verify the usage output and a zero exit status.',[
  project(cli),files(),fill('.artifactInput input','["--help"]'),button('Run artifact'),wait('.artifactOutput:has-text("usage")'),wait('text=Exit 0')
],{docker:true});
story('workflow','Start with a failing test','In a Docker Python command line project open Settings → Workflows. Choose Test first and check the update. Ask the agent to print Welcome. A new assertion fails first. After the edit the same test passes. Run the artifact to see the greeting.',[
  project(cli),nav('Settings'),click('aside a:text-is("Workflows")'),select('.preferences main select','tdd'),wait('text=Workflow updated.'),nav('Workspace'),
  type('#task','Print Welcome on startup. Test the output of app.run first.'),button('Send task'),
  wait('.stage.green >> nth=0'),wait('.stage.refactor >> nth=0'),wait('button:text-is("Send task")'),
  files(),button('Run artifact'),wait('.artifactOutput:has-text("Welcome")')
],{docker:true});
story('harness','Limit command tools','In a Docker project open Settings → Harness. Choose Structured tools only and check for the update. Model sampling has its own Model tuning panel.',[
  project(cli),nav('Settings'),click('aside a:text-is("Harness")'),select('.preferences main select:not(.usa-select)','tools'),wait('text=Command tools updated.'),click('aside a:text-is("Model tuning")'),button('New profile'),wait('label:text-is("Temperature")')
],{docker:true});
story('job','Return to a background job','In a named Docker project request a file review and choose Run in background. Leave Jobs, then return and view the finished session. Keep the computer, Docker and model server running.',[
  project(cli),type('#task','Read main.py and report its purpose.'),button('Run in background'),wait('text=Background jobs · 1'),nav('Projects'),pause(2),nav('Jobs'),wait('text=Stop reason'),click('a:text-is("View session")'),wait('text=I reviewed main.py. >> nth=0')
],{docker:true});
story('undo','Compare and undo a change','Edit app.py in Files. Back in Workspace open Revision history, compare the previous revision, then undo the change. Reopen the file and verify the original function.',[
  project(cli),files(),click('.tree :text-is("app.py")'),button('Edit file'),fill('textarea','def run(args):\n    print("Hello")'),button('Save edit'),wait('text=Saved to project'),nav('Workspace'),button('Revision history'),button('Compare'),wait('text=Changes since'),button('Close'),button('Undo last change'),files(),click('.tree :text-is("app.py")'),wait('pre:has-text("pass")')
],{docker:true});
story('export','Download a standalone website','In Files and preview open Export options and download standalone HTML. Review the code, then open the downloaded file offline. The form should work without the project server. Use the source ZIP for the editable files.',[
  project('applet-form'),preview(),button('Export options'),button('Download standalone HTML')
],{download:'form'});
story('replay','Save an interactive session replay','Open the session viewer after a task, choose Export session and download the interactive replay. Open the saved HTML locally. Review all prompts, source and tool output before sharing.',[
  project(web),ask('Review the starter.'),button('Open viewer'),button('Export session'),button('Download interactive replay')
],{download:'replay'});
module.exports=stories;
