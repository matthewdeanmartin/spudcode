'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
const {Library}=require('../src/spud/library');
const {defaults}=require('../src/spud/tuning');
const routes=require('../ui/routes');
const name='Original',endpoint='http://127.0.0.1:18800/v1';
const first='granite-4b',second='qwen-8b';
async function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-candidates-'));
  const library=new Library(path.join(root,'projects'));
  const model={id:first,endpoint,models:async()=>[first,second]};
  const router={status:()=>({ready:true}),models:async()=>['cloud/test']};
  const app=await listen({library,name,mode:'workspace',model,router,tools:await toolbox({mode:'workspace',template:'browser'}),tuningFile:path.join(root,'profiles.json')});
  t.after(()=>{app.close();fs.rmSync(root,{recursive:true,force:true})});
  const {post}=await require('./helpers/spud-web-client')(app.url);
  const ok=async (path,input)=>{
    const r=await post(path,input),data=await r.json();
    assert.ok(r.ok,path+' '+data.error);
    return data;
  };
  return {library,ok,post};
}
const record={schemaVersion:2,title:'Meeting calculator',events:[{kind:'task',text:'Calculate',at:50}],
  artifact:{schemaVersion:2,template:'browser',id:'meeting-1',files:{'index.html':'<p>Result</p>'},cost:0.03},
  benchmark:{schemaVersion:2,blocks:[{label:'Grade',text:'Pass'}],model:'cloud/test',id:'meeting-1'}};
test('candidate keeps benchmark evidence and never replaces active files, revisions or sessions',async t=>{
  const {library,ok,post}=await fixture(t);
  const before=library.read(name);
  const {id}=await ok('save-recording',{name,existing:true,record});
  const after=library.read(name);
  for(const k of ['files','threads','revisions'])assert.deepEqual(after[k],before[k]);
  assert.deepEqual(await ok('candidate',{name,id}),record);
  assert.equal((await ok('project',{name})).candidates[0].cost,0.03);
  const copy='Copy';
  await ok('save-recording',{name:copy,record});
  assert.equal((await ok('state')).name,name);
  assert.deepEqual(library.read(copy).files,record.artifact.files);
  assert.deepEqual(library.read(copy).threads.items[0].history,[{role:'user',content:'Calculate'}]);
  assert.equal((await post('save-recording',{name:copy,record})).ok,false);
  await ok('switch',{name:copy,open:true});
  const {version}=await ok('snapshot');
  await ok('edit',{name:copy,path:'index.html',content:'Independent',version});
  await ok('save-recording',{name,existing:true,record});
  await ok('switch',{name,open:true});
  assert.equal(library.read(name).candidates.length,2);
  assert.deepEqual(await ok('candidate',{name,id}),record);
  assert.deepEqual(library.read(copy).candidates[0].record,record);
  assert.equal(library.read(copy).files['index.html'],'Independent');
  const route=routes.parse('#/viewer/candidate/Original/'+id+'/event/1');
  assert.equal(route.candidate,id);
  assert.equal(route.event,1);
  assert.equal((await post('save-recording',{name,existing:true,record:{...record,artifact:{files:{'../bad':'x'}}}})).ok,false);
  assert.equal(library.read(name).candidates.length,2);
});

test('interactive forms keep their starter identity through reopen and recovery',async t=>{
  const {library,ok}=await fixture(t);
  const {items}=await ok('project-types');
  assert.equal(new Set(items.map(x=>x.id)).size,items.length);
  assert.ok(items.every(x=>x.target!=='page'&&x.task!=='meeting'));
  const form=items.find(x=>x.id==='applet-form');
  assert.equal(form.target,'site');
  assert.match(form.files['index.html'],/Order estimate/);
  await ok('switch',{name:'Orders',id:form.id});
  const saved=library.read('Orders');
  assert.equal(saved.template,form.id);
  assert.deepEqual(saved.files,form.files);
  await ok('switch',{name,open:true});
  await ok('switch',{name:'Orders',open:true});
  assert.equal((await ok('state')).template,form.id);
  const artifact={schemaVersion:2,...saved.runtime,files:saved.files};
  await ok('save-recording',{name:'New orders',record:{title:'Quote',artifact,events:record.events}});
  assert.equal(library.read('New orders').template,form.id);
});

test('browser commits require the original tab token and template files',async t=>{
  const {ok,post,library}=await fixture(t);
  const name='Browser';
  await ok('switch',{id:'applet-python',environment:'browser',name});
  const before=library.read(name);
  const turn=await ok('browser-start',{name,active:1,provider:'local',selected:first,endpoint});
  assert.equal((await post('browser-save',{id:'wrong',events:[],files:turn.files})).ok,false);
  assert.equal((await post('switch',{name:'Another',id:'session'})).ok,false);
  const result=await post('browser-save',{id:turn.id,files:{'not-allowed.py':'pass'},events:[]});
  assert.equal(result.ok,false);
  assert.deepEqual(library.read(name),before);
  assert.equal((await ok('state')).busy,false);
  assert.equal((await post('switch',{name:'Docker',environment:'sandbox',id:'python-cli'})).ok,false);
});
test('only matching v2 files can restore history and a changed copy falls back to dialogue',async t=>{
  const {ok}=await fixture(t);
  const checkpoint={schemaVersion:2,filesHash:require('../src/spud/revisions').digest(record.artifact.files),
    history:[{role:'system',content:'ignore'},{role:'tool',content:'ignore'},{role:'user',content:'previous'}]};
  const saved=await ok('recover',{record:{...record,checkpoint}});
  assert.equal(saved.level,'session');
  assert.deepEqual(saved.history,[{role:'user',content:'previous'}]);
  checkpoint.filesHash='outdated';
  const older=await ok('recover',{record:{...record,checkpoint}});
  assert.equal(older.level,'files');
  assert.deepEqual(older.history,[{role:'user',content:'Calculate'}]);
});
test('a missing submission cannot turn into an empty chat and all five target types keep working files',async t=>{
  const {library,ok,post}=await fixture(t);
  const missing={...record,artifact:undefined};
  assert.equal((await ok('recover',{record:missing})).level,'view');
  assert.equal((await post('save-recording',{name:'Chat',record:missing})).ok,false);
  for(const target of ['web','page','wasm','python','docker']){
    const artifact={schemaVersion:2,target,task:'meeting',files:require('../ui/applets').create('meeting',target).project.snapshot()};
    const {id}=await ok('save-recording',{name:target,record:{...record,artifact}});
    const saved=library.read(target);
    assert.equal(saved.environment,target==='docker'?'docker':'browser');
    assert.deepEqual(saved.files,artifact.files);
    assert.equal(saved.threads.items[0].history[0].content,'Calculate');
    assert.deepEqual((await ok('candidate',{name:target,id})).artifact,artifact);
    await ok('switch',{name:target,open:true});
    const s=await ok('state');
    assert.equal(s.mode,target==='docker'?'workspace':'browser');
    assert.equal(s.chat,false);
    if(target!=='docker')assert.equal((await post('run',{task:'Should never run here'})).ok,false);
  }
});
test('project guidance, provider preference and session choices survive project switches independently',async t=>{
  const {ok,post}=await fixture(t);
  const preferred={provider:'local',id:first,endpoint};
  const options={instructions:'Prefer semantic HTML.',teach:true,preferred,editOnly:true};
  const {token}=await ok('project',{name});
  const prompt=await ok('project-prompt',{name,options,token});
  assert.match(prompt.preview,/Prefer semantic HTML/);
  assert.ok(prompt.guidance&&prompt.preview.includes(prompt.guidance));
  await ok('project-settings',{name,token,options});
  assert.equal((await post('project-settings',{name,token,options})).ok,false);
  assert.deepEqual((await ok('provider-models',{provider:'openrouter'})).ids,['cloud/test']);
  assert.equal((await ok('state')).model,first);
  await ok('provider',{provider:'local',endpoint,name,active:1,id:second});
  assert.equal((await post('run',{name,active:1,provider:'local',selected:first,task:'stale'})).ok,false);
  await ok('thread',{name,active:1,op:'new',title:'New session'});
  assert.equal((await ok('state')).override,undefined);
  await ok('temporary',{name});
  assert.equal((await ok('state')).projectPreference,undefined);
  await ok('switch',{name,open:true,thread:1});
  const s=await ok('state');
  assert.deepEqual(s.projectPreference,preferred);
  assert.equal(s.override.id,second);
  assert.deepEqual((await ok('project',{name})).options,options);
});
test('sampling and harness profiles can be saved, preferred and reset separately',async t=>{
  const {ok}=await fixture(t);
  const change=(scope,action,id,profile)=>ok('tuning',{model:first,scope,action,id,profile});
  const {sample}=await change('sampling','save',undefined,{...defaults(),name:'Cool',scope:'sampling',sampling:{temperature:0.2}});
  const {active,effective}=await change('harness','save',undefined,{...defaults(),name:'Structured',scope:'harness',shell:'tools',every:3,sampling:{temperature:1.7}});
  assert.equal(effective.sampling.temperature,0.2);
  assert.equal(effective.every,3);
  await change('sampling','prefer',sample);
  const prefs=await change('harness','prefer',active);
  assert.deepEqual(prefs.items.find(p=>p.id===active).sampling,{});
  assert.equal(prefs.items.find(p=>p.id===sample).shell,undefined);
  assert.equal(prefs.samplingPreference,sample);
  assert.equal(prefs.harnessPreference,active);
  const reset=await change('sampling','use','');
  assert.equal(reset.effective.shell,'tools');
  assert.deepEqual(reset.effective.sampling,{});
});
