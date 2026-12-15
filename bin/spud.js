#!/usr/bin/env node
'use strict';
const readline=require('node:readline');
const {Session}=require('../src/spud/session');
const {LocalModel}=require('../src/spud/model');
const {render,clean}=require('../src/spud/events');

function options(args) {
  const opt={mode:'sandbox',include:[],endpoint:process.env.SPUD_ENDPOINT||process.env.SMALLCODE_BASE_URL||'http://127.0.0.1:18800/v1'};
  for(let i=0;i<args.length;i++){
    const key=args[i];
    if(key==='--templates')return {templates:true};
    if(key==='--help')return {help:true};
    if(key==='--classic')continue;
    if(key==='--web'){opt.web=true;continue}
    if(key==='--starter'){opt.starter=true;continue}
    if(key==='--include'&&args[i+1]){opt.include.push(args[++i]);continue}
    if(!['--name','--open','--template','--mode','--model','--endpoint','--task','--stack','--fallback','--secondary'].includes(key)||!args[i+1])throw Error('Unknown or incomplete option '+key);
    opt[key.slice(2)]=args[++i];
  }
  if(!['draft','workspace','sandbox'].includes(opt.mode))throw Error('Unsupported mode');
  if(opt.template){
    const t=require('../src/spud/catalog').get(opt.template);
    if(opt.stack&&opt.stack!==t.stack)throw Error('Template and stack disagree');
    opt.stack=t.stack;
  }
  return opt;
}
async function main(){
  const opt=options(process.argv.slice(2));
  if(opt.help)return console.log('spud [--classic|--web] [--mode sandbox|workspace|draft] [--stack python|javascript|ruby|powershell|bash|sqlite] [--include FILE] [--name NAME | --open NAME] [--starter | --template ID | --templates] [--endpoint URL] [--model ID] [--fallback ID] [--secondary URL] [--task TEXT]');
  const {catalog}=require('../src/spud/catalog');
  const menu=()=>catalog.forEach((t,i)=>console.log(i+1,t.id,'·',t.title,'·',t.guide));
  if(opt.templates)return menu();
  const library=new (require('../src/spud/library').Library)();
  if(opt.open&&(opt.template||opt.name||opt.starter||opt.include.length||opt.stack))throw Error('Open a saved project without new files or stack flags');
  const prior=opt.open?library.read(opt.open):null;
  if(prior)Object.assign(opt,{name:prior.name,template:prior.template,stack:prior.stack});
  if(process.stdin.isTTY&&!opt.web&&!opt.task&&!opt.stack&&!opt.starter&&!opt.include.length&&opt.mode!=='draft'){
    menu();
    const chooser=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
    try{
      const choice=(await chooser.question('New project · number or ID (Enter for empty Python workspace) › ')).trim();
      if(choice)opt.template=catalog[Number(choice)-1]?.id||choice;
      if(choice&&!opt.name)opt.name=(await chooser.question('Project name › ')).trim();
    }finally{chooser.close()}
  }
  if(opt.template&&!opt.name&&process.stdin.isTTY&&!opt.task){
    const prompt=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
    try{opt.name=(await prompt.question('Project name › ')).trim()}finally{prompt.close()}
    if(!opt.name)throw Error('Choose a project name');
  }
  const model=new LocalModel(opt.endpoint,opt.model);
  const tools=await require('../src/spud/tools').toolbox(opt);
  const fallback=opt.fallback||opt.secondary?new LocalModel(opt.secondary||opt.endpoint,opt.fallback):null;
  if(opt.web){
    if(opt.task)throw Error('Use the web prompt or --task separately');
    const app=await require('../src/spud/web').listen({...opt,model,tools,fallback,library,prior});
    console.log('Open '+app.url);
    process.on('SIGINT',()=>app.close());
    return;
  }
  const session=new Session({model,tools,fallback,sink:e=>{const text=render(e);if(text)console.log(text)}});
  if(opt.name)library.attach(session,opt.name,prior);
  process.on('SIGINT',()=>session.cancel());
  if(opt.task){
    const r=await session.run(opt.task);
    if(tools.project)console.log(JSON.stringify(tools.project.snapshot()));
    if(r.reason!=='answered')process.exitCode=1;
    return;
  }
  console.log('SpudCode · '+opt.mode+' · '+model.endpoint+' · /help');
  const rl=readline.createInterface({input:process.stdin,output:process.stdout,prompt:'› '});
  rl.on('SIGINT',()=>session.active?session.cancel():rl.close());
  if(process.stdin.isTTY && !rl.closed)rl.prompt();
  for await(const line of rl){
    const text=line.trim();
    try{
      if(['/quit','/q'].includes(text))break;
      else if(text==='/model')console.log(clean((await session.model.models(new AbortController().signal)).join('\n')));
      else if(text.startsWith('/model ')){
        const id=text.slice(7).trim();
        if(!(await session.model.models(new AbortController().signal)).includes(id))throw Error('Model not served');
        session.model.id=id;
      }else if(text==='/stats')console.log(opt.mode,clean(session.model.id||'auto'),session.history.length,'messages');
      else if(text==='/resume'){
        if(!session.pending)throw Error('No pending handoff');
        const next=fallback||session.model;
        await next.connect(new AbortController().signal);
        session.model=next;
        await session.run(session.pending);
      }
      else if(text==='/check')await session.verify();
      else if(text==='/history')console.table(session.revisions?.list()||[]);
      else if(text==='/undo')session.restore();
      else if(text.startsWith('/restore '))session.restore(Number(text.slice(9)));
      else if(/^\/diff( |$)/.test(text)&&session.revisions)console.log(clean(session.revisions.diff(Number(text.slice(6))||session.undoId)));
      else if(text==='/files')console.log(tools.project?.names.join(', ')||'No files');
      else if(text.startsWith('/show ')&&tools.project)console.log(clean(tools.project.read(text.slice(6))));
      else if((text==='/save'||text.startsWith('/save '))&&tools.project)console.log('Exported to '+tools.project.save(text.slice(6).trim()||process.cwd(),session.name?require('../src/spud/library').slug(session.name):undefined));
      else if(text==='/clear')session.history=[];
      else if(text.startsWith('/'))console.log('/model [ID] · /stats · /resume · /check · /history · /diff [ID] · /undo · /restore ID · /files · /show NAME · /save [directory] · /clear · /quit · Ctrl+C cancels');
      else if(text)await session.run(text);
    }catch(e){console.error(clean(e.message))}
    if(process.stdin.isTTY && !rl.closed)rl.prompt();
  }
}
if(require.main===module)main().catch(e=>{console.error(clean(e.message));process.exitCode=1});
module.exports={options};
