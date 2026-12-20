'use strict';
// One model, one creation pass. The private grader
// first sees the source after the session has returned.
const cli=require('./cli');
const kiosk=require('./kiosk');
const {worker}=require('../containers/run');

const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
const grader=require('./check-dating');
const task=require('./write-dating');

async function run(model,sink=()=>{},app='dating',options={}){
  const {retryBusy,account}=require('./provider');
  if(model.provider==='openrouter')model=retryBusy(Object.create(model),undefined,app.startsWith('hunt-'));
  return account(await attempt(model,sink,app,options));
}
async function attempt(model,sink,app,options){
  const office=require('./office/web/catalog').find(app);
  if(options.profile===undefined){
    const profile=new (require('../src/spud/tuning').Presets)().recommend(model.id,model.provider||'local',model.endpoint,office?.journey||office?.data?'site':undefined);
    if(profile)options={...options,profile,...(!options.editingMode&&(office||options.mode==='template')?{editingMode:profile.editingMode}:{})};
  }
  if(office)return require('./office/web/run').single(office,model,sink,options);
  const applet=require('../ui/applets').catalog.find(a=>a.id===app);
  if(applet)return require('./applets').single(applet,model,sink,options);
  const hunt=require('./hunt');
  if(Object.hasOwn(hunt.definitions,app))return hunt.run(model,sink,app,options);
  const shells=require('./shells');
  if(Object.hasOwn(shells.definitions,app))return shells.run(model,sink,app,options);
  const {signal,budgetMs,mode='guided',provider='openrouter',editingMode='tools'}=options;
  const whole=editingMode==='whole-files';
  if(whole&&mode!=='template')throw Error('Whole-file suite runs require neutral starters.');
  const starter=mode==='template'||mode==='tdd';
  const blog=app==='kiosk';
  const tools=await toolbox({mode:'sandbox',shell:options.shell,stack:blog?'javascript':'python',template:starter?(blog?'browser':'python-cli'):undefined});
  signal?.throwIfAborted();
  const extra=Object.hasOwn(cli.definitions,app)?cli.challenge(app,starter,tools):null;
  const required=extra?extra.required:starter?(blog?'src/store.mjs':'main.py'):(blog?'store.mjs':'game.py');
  const gates=require('./public-gates')[app];
  const contract=mode==='agent'?null:extra?extra.contract:starter?{
    independentExamples:!blog,
    required:[...new Set([...tools.contract.required,required])],
    async probe(files,execute,signal){
      if(blog){
        // Public interface from the prompt. No hidden grader fixtures.
        const command=`node --input-type=module -e "import {createStore} from './src/store.mjs'; const store=createStore({getItem:()=>null,setItem(){}}); for(const key of ['posts','post','comment']) if(typeof store?.[key]!=='function') throw Error('Missing store method: '+key)"`;
        const r=await execute({project:files,command},signal);
        return {ok:r.status===0&&!r.error,text:(r.stderr||r.error||r.stdout||'').slice(-900)};
      }
      return gates.check({'game.py':files['main.py']},job=>worker(null,null,'play',
        {...job,filename:'main.py',app:files['app.py']||''},undefined,signal),signal);
    },
    async check(files,execute,signal){
      const result=await tools.contract.check(files,execute,signal);
      if(blog||!result.ok)return result;
      return {...await this.probe(files,execute,signal),tests:result.tests,examples:true};
    }
  }:gates;
  if(contract?.probe)tools.setExamples(contract.probe.bind(contract));
  else if(contract&&app==='dating')tools.setExamples(contract.check.bind(contract));
  const events=[];
  const initial=tools.project.snapshot();
  let prompt=blog?kiosk.prompt:task.prompt;
  if(starter)prompt=blog?prompt.replaceAll('store.test.mjs','test/app.test.mjs').replaceAll('store.mjs','src/store.mjs').replaceAll('app.mjs','src/main.mjs'):
    prompt.replace('game.py from scratch','main.py in the starter, keeping logic in app.py and replacing tests/test_cli.py with matching pytest checks');
  if(starter)prompt+=' Implement the requested behavior and update the starter tests.';

  if(extra)prompt=extra.prompt;
  if(whole){
    tools.wholeFiles={paths:[...new Set([...tools.project.names,required])]};
    tools.fileBrief=tools.contract.guide+'. SpudCode runs your tests in a fresh offline Linux container.';
    prompt=prompt.replace('Use write_file to create the file. ','').replace('Save four files using write_file. ','Return the four requested files. ').replace(' Run tests.','');
  }
  const session=new Session({strategy:mode==='tdd'?'tdd':'guided',inspect:mode==='tdd'||!!options.record,model,tools,contract,required,budgetMs,record:!!options.record,sink:event=>{events.push(event);sink(event)}});
  session.options={editingMode};
  if(options.profile)require('../src/spud/tuning').apply(session,options.profile);
  session.tuning={...session.tuning,editingMode,shell:tools.shell,adaptive:session.adaptive};
  const start=Date.now();
  signal?.addEventListener('abort',()=>session.cancel(),{once:true});
  const outcome=await session.run(prompt);
  signal?.throwIfAborted();
  const elapsedMs=Date.now()-start;
  const files=tools.project.snapshot();
  const changed=!starter||Object.keys(files).some(n=>files[n]!==initial[n]&&!n.startsWith('test/')&&!n.startsWith('tests/'));
  const source=changed&&files[required]?.trim()?files[required]:null;
  const details=extra?(source?await cli.grade(app,files,tools.worker.execute,signal):{summary:'No submission',checks:[]}):blog?await kiosk.grade(files,tools.worker.execute,starter):source ? grader.gradeTranscripts(source,await worker(null,null,'play',{source,inputs:grader.inputs(),...(starter?{filename:'main.py',app:files['app.py']||''}:{})}))
    : {summary:'Missing game.py',source:null,checks:[]};
  const score=source?details.checks.filter(c=>c.passed).length:null;
  return {schemaVersion:2,checkpoint:require('../src/spud/schema').capture(session),template:tools.contract?.id,app,shell:tools.shell,adaptive:session.adaptive,tuning:session.tuning,rubric:app==='reader'?'v3':extra?'v2':'v1',files,initial,prompt,teaching:!!tools.teach,verification:outcome.verification,model:model.id,provider,trace:model.trace,mode,elapsedMs,score,details,
    image:tools.image,editingMode,toolsOffered:whole?[]:tools.schemas.map(s=>s.function.name),stopReason:outcome.reason,
    toolCalls:outcome.calls,events};
}
module.exports={run};
