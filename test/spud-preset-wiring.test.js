'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
const {Library}=require('../src/spud/library');
const {Router}=require('../src/spud/router');
const {Session}=require('../src/spud/session');
const Applets=require('../ui/applets');
const presets=require('../src/spud/website-presets.json');

test('browser data recovery can lower effort for one request without replacing server settings',async()=>{
  const broker=require('../src/spud/browser-turn').turns(),seen=[];
  const session={name:'report',threads:{active:'one'},runtime:{task:'data',target:'site'},
    tools:Applets.toolbox(Applets.create('data','site')),history:[],diskToken:()=>1,
    tuning:{hints:true,sampling:{temperature:0.2}},
    model:{id:'mock',provider:'openrouter',async chat(m,t,s,sampling){seen.push(sampling)}}};
  const {id}=broker.start(session,{name:'report',active:'one',provider:'openrouter',selected:'mock'});
  const chat=lowEffortRetry=>broker.handle(session,'/browser-chat',{id,events:[],messages:[],tools:[],lowEffortRetry});
  await chat(true);
  await chat(false);
  session.tuning.sampling={reasoning:{effort:'high'}};
  await chat(true);
  await broker.handle(session,'/browser-abort',{id});
  assert.deepEqual(seen,[{temperature:0.2,reasoning:{effort:'low'}},{temperature:0.2},{reasoning:{effort:'high'}}]);
});

test('OpenRouter website recommendations reach browser requests on project and model changes',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-presets-'));
  const requests=[];
  const router=new Router({key:'test-only'},async(url,opts)=>{
    if(url.endsWith('/models'))return {ok:true,json:async()=>({data:presets.map(p=>({
      id:p.model,supported_parameters:['tools','reasoning']}))})};
    requests.push(JSON.parse(opts.body));
    return {ok:true,status:200,json:async()=>({choices:[{message:{content:'done'},finish_reason:'stop'}]})};
  });
  const app=await listen({library:new Library(path.join(root,'projects')),name:'Start',mode:'workspace',
    model:{id:'first',endpoint:'http://127.0.0.1:18800/v1'},router,
    tools:await toolbox({mode:'workspace',template:'browser'}),tuningFile:path.join(root,'profiles.json')});
  t.after(()=>{app.close();fs.rmSync(root,{recursive:true,force:true})});
  const {post}=await require('./helpers/spud-web-client')(app.url);
  async function ok(route,input={}){
    const response=await post(route,input),data=await response.json();
    assert.ok(response.ok,route+' '+data.error);
    return data;
  }
  for(const p of presets){
    await ok('provider',{provider:'openrouter',id:p.model,discovery:'text'});
    if(p===presets[0])await ok('switch',{name:'Demo',id:'applet-site'});
    const state=await ok('state');
    const start=await ok('browser-start',{name:state.name,active:state.active,selected:state.model,
      provider:state.provider,endpoint:state.endpoint});
    const {id,runtime:r}=start;
    const model={id:p.model,provider:'openrouter',connect:async()=>p.model,
      chat:(messages,tools)=>ok('browser-chat',{id,messages,tools,events:[]})};
    const tools=Applets.toolbox(Applets.create(r.task,r.target,start.files,r.spec),async()=>({ok:true,text:'ok'}),false);
    const session=new Session({model,tools,temporary:true,maxTurns:1,tuning:start.tuning,adaptive:start.adaptive});
    session.options=start.options;
    await session.run('Make a calculator');
    await ok('browser-abort',{id});
    const body=requests.at(-1);
    assert.equal(body.model,p.model);
    assert.equal(body.tools?.length??0,p.editingMode==='whole-files'?0:p.toolMenu==='compact'?3:5,p.model);
    for(const [key,value] of Object.entries(p.sampling))assert.equal(body[key],value,p.model+' '+key);
    assert.equal(body.reasoning?.effort,p.effort==='default'?undefined:p.effort,p.model);
  }
});
