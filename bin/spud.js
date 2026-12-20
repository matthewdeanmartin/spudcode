#!/usr/bin/env node
'use strict';
const {LocalModel}=require('../src/spud/model');
const {clean}=require('../src/spud/events');

function options(args) {
  const opt={mode:'sandbox',include:[],endpoint:process.env.SPUD_ENDPOINT||process.env.SMALLCODE_BASE_URL||'http://127.0.0.1:18800/v1'};
  for(let i=0;i<args.length;i++){
    const key=args[i];
    if(key==='--jobs')return {jobs:true};
    if(key==='--background'){opt.background=true;continue}
    if(key==='--templates')return {templates:true};
    if(key==='--help')return {help:true};
    if(key==='--classic')continue;
    if(key==='--no-browser'){opt.noBrowser=true;continue}
    if(key==='--web'){opt.web=true;continue}
    if(key==='--starter'){opt.starter=true;continue}
    if(key==='--include'&&args[i+1]){opt.include.push(args[++i]);continue}
    if(!['--shell','--provider','--strategy','--name','--open','--template','--mode','--model','--endpoint','--task','--stack','--fallback','--secondary'].includes(key)||!args[i+1])throw Error('Unknown or incomplete option '+key);
    opt[key.slice(2)]=args[++i];
  }
  if(opt.provider&&!['openrouter','local'].includes(opt.provider))throw Error('Choose local or openrouter');
  if(!['draft','workspace','sandbox','browser'].includes(opt.mode))throw Error('Unsupported mode');
  if(opt.mode==='browser'){
    if(!opt.web||Object.keys(opt).some(k=>!['mode','endpoint','provider','web','noBrowser','model','include'].includes(k))||opt.include.length)
      throw Error('Browser projects use --web with optional --provider, --endpoint, --model and --no-browser');
    return opt;
  }
  if(opt.template&&opt.template!=='session'){
    const t=require('../src/spud/catalog').get(opt.template);
    if(opt.stack&&opt.stack!==t.stack)throw Error('Template and stack disagree');
    opt.stack=t.stack;
  }
  return opt;
}
async function main(){
  const args=process.argv.slice(2);
  if(process.stdin.isTTY&&/^--(shell|provider|strategy|name|open|template|mode|model|endpoint|task|stack|include|fallback|secondary)$/.test(args.at(-1))){
    const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
    try{
      if(args.at(-1)==='--open')console.table(new (require('../src/spud/library').Library)().list());
      if(args.at(-1)==='--template')console.table([...require('../src/spud/catalog').catalog.map(({id,title})=>({id,title})),{id:'session',title:'Session Project'}]);
      args.push((await rl.question(args.at(-1).slice(2)+' › ')).trim());
    }finally{rl.close()}
  }
  const opt=options(args);
  if(opt.mode==='browser'||opt.web&&args.every(a=>['--web','--no-browser'].includes(a))){
    const router=new (require('../src/spud/router').Router)();
    const model=opt.provider==='openrouter'?require('../src/spud/applet-web').browserRouter(router,opt.model):new LocalModel(opt.endpoint,opt.model);
    const launch=opt.noBrowser||process.env.CI?undefined:require('../src/spud/browser').openBrowser;
    const {chooser,browserLibrary}=require('../src/spud/applet-web');
    const app=await (opt.mode==='browser'?browserLibrary:chooser)({model,router,launch});
    console.log('Open '+app.url);
    launch?.(app.url).catch(()=>console.warn('Open the launch link above within two minutes.'));
    process.on('SIGINT',()=>app.close());
    return;
  }
  if(opt.help)return console.log('spud [--classic|--web] [--no-browser] [--strategy guided|tdd|investigate|agent|agent-scripts] [--shell auto|all|bash|powershell|python_c|node_e] [--mode sandbox|workspace|draft|browser] [--stack python|javascript|ruby|powershell|bash|sqlite] [--include FILE] [--name NAME | --open NAME] [--starter | --template ID | --templates] [--provider local|openrouter] [--endpoint URL] [--model ID] [--fallback ID] [--secondary URL] [--task TEXT] [--background | --jobs]');
  const catalog=[...require('../src/spud/catalog').catalog,{id:'session',title:'Session Project',guide:'Conversation only, no files or checks'}];
  const menu=()=>catalog.forEach((t,i)=>console.log(i+1,t.id,'·',t.title,'·',t.guide));
  if(opt.templates)return menu();
  const library=new (require('../src/spud/library').Library)();
  if(opt.jobs)return console.table(new (require('../src/spud/jobs').Jobs)(library).list().map(({name,thread,status,reason,model})=>({name,thread,status,reason,model})));
  if(opt.background&&(!opt.task||opt.web||!(opt.open||opt.name)))throw Error('Use --background with --task and --open or --name');
  if(opt.open&&(opt.template||opt.name||opt.starter||opt.include.length||opt.stack))throw Error('Open a saved project without new files or stack flags');
  let prior=opt.open?library.read(opt.open):null;
  if(prior)Object.assign(opt,{name:prior.name,template:prior.template,stack:prior.stack});
  if(process.stdin.isTTY&&!opt.web&&!opt.task&&!opt.template&&!opt.stack&&!opt.starter&&!opt.include.length&&opt.mode!=='draft'){
    menu();
    const saved=library.list().filter(p=>!p.invalid);
    if(saved.length&&!opt.name)console.log('O · Open a saved project');
    const chooser=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
    try{
      const choice=(await chooser.question('New project · number or ID (Enter for empty Python workspace) › ')).trim();
      if(choice.toLowerCase()==='o'&&saved.length&&!opt.name){
        saved.forEach((p,i)=>console.log(i+1,p.name));
        const answer=(await chooser.question('Saved project · number or name › ')).trim();
        prior=library.read(saved[Number(answer)-1]?.name||answer);
        Object.assign(opt,{name:prior.name,template:prior.template,stack:prior.stack});
      }else if(choice)opt.template=catalog[Number(choice)-1]?.id||choice;
    }finally{chooser.close()}
  }
  if(opt.template&&!opt.name&&process.stdin.isTTY&&!opt.task){
    const prompt=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
    try{opt.name=(await prompt.question('Project name › ')).trim()}finally{prompt.close()}
    if(!opt.name)throw Error('Choose a project name');
  }
  const router=new (require('../src/spud/router').Router)();
  const model=opt.provider==='openrouter'?router.client(opt.model):new LocalModel(opt.endpoint,opt.model);
  if(opt.provider==='openrouter'&&(opt.fallback||opt.secondary))throw Error('Configure fallback with a local provider.');

  const launchMode=opt.mode==='sandbox'&&prior?.options?.editOnly?'workspace':opt.mode;
  if(prior?.runtime&&!opt.web)throw Error('Open this project in the installed web workspace.');
  const tools=prior?.runtime?await require('../src/spud/project-types').prepare(launchMode,prior,opt.shell):
    await require('../src/spud/tools').toolbox({...opt,mode:launchMode});
  const fallback=opt.fallback||opt.secondary?new LocalModel(opt.secondary||opt.endpoint,opt.fallback):null;
  if(opt.web){
    if(opt.task)throw Error('Use the web prompt or --task separately');
    const launch=opt.noBrowser||process.env.CI?undefined:require('../src/spud/browser').openBrowser;
    const app=await require('../src/spud/web').listen({...opt,router,launch,model,tools,fallback,library,prior});
    console.log('Open '+app.url);
    launch?.(app.url).catch(()=>console.warn('Automatic launch failed. Open the link above within two minutes.'));
    process.on('SIGINT',()=>app.close());
    return;
  }
  const interactive=require('../src/spud/console');
  const session=interactive.create(model,tools,fallback);
  if(opt.strategy)session.setStrategy(opt.strategy);
  if(opt.name)library.attach(session,opt.name,prior);
  if(opt.background){
    const job=await new (require('../src/spud/jobs').Jobs)(library).start(session,launchMode,opt.task);
    console.log('Started '+job.name+' · '+job.id+' · view with --jobs');
    return;
  }
  if(opt.task){
    process.on('SIGINT',()=>session.cancel());
    const r=await session.run(opt.task);
    if(tools.project)console.log(JSON.stringify(tools.project.snapshot()));
    if(r.reason!=='answered')process.exitCode=1;
    return;
  }
  await interactive.start(session,opt.mode,library);
}
if(require.main===module)main().catch(e=>{console.error(clean(e.message));process.exitCode=1});
module.exports={options};
