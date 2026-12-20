'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {once}=require('node:events');
const {Library}=require('../../src/spud/library');
const {LocalModel}=require('../../src/spud/model');
const {listen}=require('../../src/spud/web');
const {toolbox}=require('../../src/spud/tools');
const granite=require('./granite.json');
const meeting='function main([n,m,r]) { return n < 1 || m < 0 || r < 0 ? -1 : Math.round(n*m*r/60) }';
const attempts=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
function seed(root){
  fs.mkdirSync(root);
  attempts.forEach((id,i)=>{
    const app=require('../../ui/applets').create('meeting','web');
    const files={...app.project.snapshot(),'app.js':i?'function main([n,m,r]) { return Math.round(n*m*r/60) }':meeting};
    const row={id,model:i?'practice-b':'practice-a',mode:'applet',app:'meeting-web',task:'meeting',target:'web',shell:'tools',
      provider:'local',status:'finished',campaign:'Practice',started:Date.now()-i*1000,score:i?7:9,files,prompt:app.prompt,
      events:[{at:1,kind:'task',text:app.prompt},{at:2,kind:'answer',text:i?'Added the cost formula.':'Added the formula and input validation.'}]};
    for(const suffix of ['','.summary'])fs.writeFileSync(path.join(root,id+suffix+'.json'),JSON.stringify(row));
  });
}
function responses(id){
  const write=(path,content)=>['write_file',{path,content}];
  const script=({
    tip:[write(granite.path,granite.content)],
    python:[write('app.py','def main(data):\n    return data * 2\n')],
    wasm:[write('app.wat','(module (func (export "main") (param i32 i32 i32) (result i32) local.get 0 local.get 1 i32.add local.get 2 i32.add))')],
    repair:[write('app.js','function main(data) { return data * 2 }')],
    challenge:[write('app.js',meeting)],
    modular:[
      ['edit_files',{operations:[{op:'write',path:'src/plan.txt',content:'use 2'},{op:'move',path:'src/plan.txt',to:'plan.txt'}]}],
      ['transform',{source:"project.write('src/lib/fail.js','bad'); throw Error('discard me')"}],
      ['transform',{source:"if(project.read('plan.txt')!=='use 2')throw Error('missing plan');project.write('src/lib/step.js','export const step=2;');project.write('src/count.js',\"import {step} from './lib/step.js'; export const next = x => x + step;\");return project.search('step')"}],
      ['interact',{actions:['?*','add','!result=2']}]
    ],
    unguided:[['bash',{command:'node -e "console.log(6*7)"'}],write('app.js','function main(x){return x*2}')],
    gallery:[write('app.js',`function onLoad(){
      const input=document.createElement('input');
      input.id='refunds';input.type='checkbox';
      document.getElementById('controls').replaceChildren(input);
    }
    function calculate(rows){return rows}
    window.SpudData.start(calculate,onLoad);`)],
    continue:[write('app.js',meeting.replace('n*m*r/60','1.1*n*m*r/60'))],
    workflow:[
      write('tests/test_cli.py',require('../../src/spud/catalog').filesFor('python-cli')['tests/test_cli.py']+
        '\n\ndef test_welcome(capsys):\n    from app import run\n    run(None)\n    assert capsys.readouterr().out.strip() == "Welcome"\n'),
      write('app.py','def run(args):\n    print("Welcome")\n'),['run_tests',{}]
    ],
    job:[['read_file',{path:'main.py'}]]
  })[id]||[];
  let i=0;
  return async()=>{
    await new Promise(r=>setTimeout(r,id==='job'?1400:id==='workflow'?1000:280));
    const next=script[i++];
    return {message:next?{role:'assistant',tool_calls:[{type:'function',id:'step'+i,function:{name:next[0],arguments:JSON.stringify(next[1])}}]}:
      {role:'assistant',content:id==='job'?'I reviewed main.py. It defines the command line entry point.':'Ready for review.'}};
  };
}
async function start(story){
  if(story.demo){
    const server=require('../pages.cjs').preview(0);
    await once(server,'listening');
    return {url:'http://127.0.0.1:'+server.address().port+'/spudcode/',close:()=>server.close()};
  }
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-tour-')),runsRoot=path.join(root,'runs');
  const chat=responses(story.id);
  const local=http.createServer(async(req,res)=>{
    req.resume();
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify(req.method==='GET'?{data:[{id:'practice-a'},{id:'practice-b'}]}:{choices:[await chat()]}));
  });
  let app;
  const close=()=>{
    app?.close();local.close();local.closeAllConnections();
    fs.rmSync(root,{recursive:true,force:true,maxRetries:5});
  };
  try{
    local.listen(0,'127.0.0.1');await once(local,'listening');
    const router={status:()=>({ready:true,source:'demo',graniteTps:15}),models:async()=>[granite.model],
      client:(id=granite.model)=>({id,provider:'openrouter',endpoint:'https://openrouter.ai/api/v1',models:router.models,chat})};
    const model=new LocalModel('http://127.0.0.1:'+local.address().port+'/v1','practice-a');
    // The Ollama preset is simulated without contacting a local user service.
    if(story.id==='ollama')model.endpoint='http://127.0.0.1:11434/v1';
    if(story.id==='startup'){
      // Simulate an empty machine. Never inspect or launch the recorder's local providers.
      const {start}=require('../../src/spud/start');
      app=await start({scan:async()=>null,routerFactory:()=>new (require('../../src/spud/router').Router)({}),
        endpoints:{ollama:'http://127.0.0.1:11434/v1',llama:'http://127.0.0.1:8080/v1',local:model.endpoint},
        run:()=>{throw Error('External processes disabled in recordings')},
        library:new Library(path.join(root,'projects')),tuningFile:path.join(root,'prefs','demo.json')});
      return {url:app.url,close};
    }
    const mode=story.docker?'sandbox':'workspace';
    if(story.seed)seed(runsRoot);
    app=await listen({mode,model,router,tools:await toolbox({mode}),library:new Library(path.join(root,'projects')),
      tuningFile:path.join(root,'prefs','demo.json'),runsRoot,benchmarkRoot:path.join(root,'benchmarks')});
    return {url:app.url,close};
  }catch(e){close();throw e}
}
module.exports={start,attempts};
