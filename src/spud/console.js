'use strict';
const {Session}=require('./session');
const {clean,render}=require('./events');
const {catalog}=require('./catalog');
const help=[
  'Projects   /new [template] · /projects · /open [name] · /name [name] · /save [directory]',
  'Files      /files · /show [file] · /find [text] · /edit [file] · /check',
  'History    /history · /diff [ID] · /undo · /restore [ID]',
  'Sessions   /sessions · /chat · /switch · /rename · /archive · /transcript',
  'Agent      /strategy [guided|tdd|investigate|agent|agent-scripts] · /shell [choice] · /model [ID] · /stats · /clear · /resume · /quit · Ctrl+C cancels',
  'Bench      /bench · /runs · /replay [ID]',
  'Type a task to ask the model. Leave an argument out for a prompt.'
].join('\n');
function create(model,tools,fallback){
  return new Session({temporary:true,inspect:true,model,tools,fallback,sink:e=>{
    const text=render(e);
    if(text)console.log(text);
  }});
}
async function start(session,mode,library){
  const rl=require('node:readline').createInterface({input:process.stdin,output:process.stdout,prompt:'› '});
  const lines=rl[Symbol.asyncIterator]();
  let bench,shell=session.tools.shell||process.env.SPUD_SHELL||'auto';
  function interrupt(){
    if(bench?.active)bench.cancel();
    else if(session.active)session.cancel();
    else rl.close();
  }
  rl.on('SIGINT',interrupt);
  process.on('SIGINT',interrupt);
  async function ask(label,optional=false){
    process.stdout.write(label+' › ');
    const {value,done}=await lines.next();
    if(done||(!optional&&!value.trim()))throw Error('Cancelled');
    return value;
  }
  async function choose(label,choices,arg){
    if(!choices.length)throw Error('No choices available for '+label);
    if(!arg){
      choices.forEach((v,i)=>console.log(i+1,clean(v)));
      arg=(await ask(label+' · number or name')).trim();
    }
    if(choices.includes(arg))return arg;
    if(/^\d+$/.test(arg)&&choices[Number(arg)-1])return choices[Number(arg)-1];
    throw Error('Unknown '+label);
  }
  const models=()=>session.model.models(new AbortController().signal);
  const saved=()=>library.list().filter(r=>!r.invalid).map(r=>r.name);
  const libraryRuns=()=>bench??=new (require('./benchmarks').Benchmarks)();
  console.log('SpudCode · '+(session.options?.editOnly?'workspace':mode)+' · '+session.model.endpoint+' · /help');
  if(session.name)console.log('Project · '+session.name);
  try{
    while(true){
      if(process.stdin.isTTY&&!rl.closed)rl.prompt();
      const {value,done}=await lines.next();
      if(done)break;
      const text=value.trim();
      if(!text)continue;
      const cmd=text.split(/\s/)[0],arg=text.slice(cmd.length).trim();
      const p=session.tools.project;
      try{
        if(!cmd.startsWith('/')){await session.run(text);continue}
        if(['/quit','/q'].includes(cmd))break;
        if(['/show','/edit','/find','/name','/save','/new','/open','/restore','/diff'].includes(cmd)&&!p)
          throw Error('Choose workspace or sandbox mode first');
        if(session.tools.chat&&['/files','/show','/edit','/find','/undo','/restore','/history','/diff','/check','/save'].includes(cmd))
          throw Error('Session Project is conversation only. Use /new for a coding project.');
        switch(cmd){
          case '/model':{
            const ids=await models();
            if(!arg&&!process.stdin.isTTY){console.log(clean(ids.join('\n')));break}
            session.model.id=await choose('Model',ids,arg);
            console.log('Using '+clean(session.model.id));break;
          }
          case '/stats':console.log(session.options?.editOnly?'workspace':mode,session.name||'temporary',clean(session.model.id||'auto'),session.history.length,'messages');break;
          case '/resume':{
            if(!session.pending)throw Error('No pending handoff');
            const next=session.fallback||session.model;
            await next.connect(new AbortController().signal);
            session.model=next;
            await session.run(session.pending);break;
          }
          case '/shell':{
            if(mode!=='sandbox'||session.options?.editOnly)throw Error('Command tools require Docker sandbox mode');
            const value=arg?.includes(',')?arg:await choose('Command tools',require('./shells').choices,arg);
            require('./shells').select(value,session.tools.stack);
            session.tools.setShell?.(value);
            shell=value;console.log('Command tools · '+shell);break;
          }
          case '/strategy':session.setStrategy(await choose('Workflow',['guided','tdd','investigate','agent','agent-scripts'],arg));console.log(session.strategy);break;
          case '/check':await session.verify();break;
          case '/history':console.table(session.revisions?.list()||[]);break;
          case '/undo':session.restore();break;
          case '/restore':
            if(!arg)console.table(session.revisions.list());
            session.restore(Number(arg||await ask('Revision ID')));break;
          case '/diff':console.log(clean(session.revisions.diff(Number(arg||session.undoId||await ask('Revision ID')))));break;
          case '/files':console.log(p?.names.join(', ')||'No files');break;
          case '/show':console.log(clean(p.read(await choose('File',p.names,arg))));break;
          case '/find':{
            const needle=(arg||await ask('Find')).toLowerCase();
            let matches=0;
            for(const file of p.names)p.read(file).split('\n').forEach((line,i)=>{
              if(line.toLowerCase().includes(needle)){console.log(clean(file+':'+(i+1)+' '+line));matches++}
            });
            console.log(matches+' matches');break;
          }
          case '/edit':{
            const file=await choose('File',p.names,arg);
            console.log(clean(p.read(file)));
            const from=await ask('Unique text'),to=await ask('Replacement (empty deletes)',true);
            session.manualEdit(file,()=>p.patch(file,from,to));
            break;
          }
          case '/projects':console.table(library.list());break;
          case '/name':
            if(session.name)throw Error('Already saved as '+session.name);
            library.attach(session,arg||await ask('Project name'));
            console.log('Saved '+session.name);break;
          case '/new':
          case '/open':{
            if(session.saveError||(!session.name&&(p.names.length||session.temporary?.current.events.length)))throw Error('Save temporary work with /name or export with /save and restart before switching.');
            const prior=cmd==='/open'?library.read(arg||await choose('Project',saved())):null;
            if(prior?.runtime)throw Error('Open this project in the installed web workspace.');
            const template=prior?prior.template:await choose('Template',[...catalog.map(t=>t.id),'session'],arg);
            const name=prior?.name||(await ask('Project name')).trim();
            const tools=await require('./tools').toolbox({mode:mode==='sandbox'&&prior?.options?.editOnly?'workspace':mode,template,shell,stack:prior?.stack});
            const next=create(session.model,tools,session.fallback);
            library.attach(next,name,prior);
            session=next;
            console.log('Project · '+session.name);break;
          }
          case '/save':{
            const dir=arg||(process.stdin.isTTY?(await ask('Export directory (Enter for current)',true)).trim():'');
            console.log('Exported to '+p.save(dir||process.cwd(),session.name?require('./library').slug(session.name):undefined));break;
          }
          case '/bench':{
            if(mode!=='sandbox'||process.env.CI||process.env.GITHUB_ACTIONS)throw Error('Requires sandbox outside CI');
            const model=await choose('Model',await models());
            const app=await choose('Challenge',['dating','kiosk','password','reader',...Object.keys(require('../../bench/shells').definitions),...Object.keys(require('../../bench/hunt').definitions)]);
            const strategy=app.startsWith('hunt-')?'hunt':app.startsWith('shell-')?'shell':await choose('Strategy',['guided','agent','template','tdd']);
            const seconds=Number(await ask(['shell','hunt'].includes(strategy)?'Seconds (1–480)':'Seconds (1–766)'));
            const {id}=libraryRuns().start(session.model.endpoint,{model,app,mode:strategy,seconds,shell},session.model);
            console.log('Running '+id+' · Ctrl+C cancels');
            await bench.done;
            console.table(bench.list().filter(r=>r.id===id));break;
          }
          case '/runs':console.table(libraryRuns().list());break;
          case '/replay':{
            const runs=libraryRuns();
            const id=await choose('Run',runs.list().map(r=>r.id),arg);
            for(const event of runs.read(id).events)console.log(clean(render(event)));
            break;
          }
          case '/clear':session.history=[];session.tools.notes?.clear();session.persist?.();break;
          case '/sessions':case '/chat':case '/switch':case '/rename':case '/archive':case '/transcript':{
            const threads=session.threads;
            if(!threads)throw Error('Name this workspace with /name first.');
            if(cmd==='/sessions'){console.table(threads.list);break}
            if(cmd==='/transcript'||cmd==='/switch'){
              if(!arg)console.table(threads.list);
              const id=Number(arg||await ask('Session ID'));
              if(cmd==='/transcript'){
                console.log(clean(require('../../ui/replay').report(threads.get(id))));
                break;
              }
              session.changeThread({op:'open',id});
            }else if(cmd==='/archive')session.changeThread({op:'archive'});
            else session.changeThread({op:cmd==='/chat'?'new':'rename',title:arg||await ask('Session title')});
            console.log('Session · '+clean(threads.current.title));break;
          }
          default:console.log(help);
        }
      }catch(e){console.error(clean(e.message))}
    }
  }finally{rl.close();process.off('SIGINT',interrupt)}
}
module.exports={create,start};
