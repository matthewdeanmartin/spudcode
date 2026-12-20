'use strict';
const {Project}=require('./project');
const {describe}=require('../../ui/artifact');
const {site,preview,standalone}=require('./artifact-site');
const {zipSync,strToU8}=require('fflate');
const {profile,sandbox}=require('./profiles');
const {Session}=require('./session');

function validate(input){
  if(!input?.files||Array.isArray(input.files)||typeof input.files!=='object'||!Object.keys(input.files).length)
    throw Error('No files retained for this artifact');
  const {files,task,target,template}=input;
  const info=describe({files,task,target,template});
  if(task==='modular'&&target==='site'&&info.kind==='browser'){
    return {files:require('../../ui/modular').project(files).snapshot(),task,target,info};
  }
  if(info.kind==='applet'){
    const app=require('../../ui/applets').create(task,target,files,input.spec);
    return {files:app.project.snapshot(),task,target,spec:input.spec,info};
  }
  const dirs=[...new Set(Object.keys(files).filter(n=>n.includes('/')).map(n=>n.split('/')[0]))];
  const project=new Project(dirs);
  project.replace(files);
  return {files:project.snapshot(),info};
}
function zip(files){
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name,data])=>[name,strToU8(data)])))).toString('base64');
}
// Use each framework's local test client inside the existing networkless Docker
// worker. Never publish a port, mount user paths or interpolate a route into code.
const service={
  flask:{shell:'python_c',command:'from app import create_app\nimport sys\nr=create_app().test_client().get(sys.stdin.read())\nprint(r.status_code)\nprint(r.get_data(as_text=True))'},
  hono:{shell:'node_e',command:'import("./src/index.mjs").then(async({default:app})=>{const r=await app.request(require("fs").readFileSync(0,"utf8"));console.log(r.status);console.log(await r.text())})'},
  sinatra:{shell:'bash',command:"ruby -r ./app -r rack/mock -e 'r=Rack::MockRequest.new(App).get(STDIN.read);puts r.status;puts r.body'"}
};
async function execute({files,info},{stdin='',argv=[]},signal){
  if(typeof stdin!=='string'||stdin.length>32768||!Array.isArray(argv)||argv.length>64||argv.some(s=>typeof s!=='string'||s.includes('\0')))
    throw Error('Provide text input and a JSON array of string arguments');
  let job={path:info.entry,argv,stdin};
  if(info.kind==='http'){
    if(!/^\/(?!\/)[\w/?&=%.+-]*$/.test(stdin))throw Error('Enter a local path such as / or /items?page=1');
    job={...service[info.id],stdin};
  }else if(info.kind==='function'){
    JSON.parse(stdin);
    job={shell:'python_c',command:'import app,json,sys\nprint(json.dumps(app.main(json.load(sys.stdin))))',stdin};
  }else if(info.id==='powershell'){
    job={shell:'powershell',command:'. ./src/Invoke-Task.ps1\n$params=ConvertFrom-Json -AsHashtable -InputObject ([Console]::In.ReadToEnd())\nInvoke-Task @params',stdin:stdin||'{}'};
  }else if(info.id==='sqlite')job.stdin=files['schema.sql']+'\n'+(stdin||files['tests/seed.sql']||'');
  else if(info.kind!=='cli')throw Error('No Docker runner for this artifact');
  const worker=await sandbox(profile(info.stack));
  const {status,stdout,stderr,error}=await worker.execute({...job,project:files},signal);
  return {status,stdout,stderr,error};
}
// Preserve live frames and draft URLs across development reloads. Recreate the
// request handler so changes to validation and exporters also take effect.
function serviceFor(parent,resources={editors:new Map()}){
  const getAssets=()=>resources.assets??=require('./applet-assets').runner(parent());
  async function handle(input,{library,model,mode,signal}){
    if(input.action==='runtime')return {origin:(await getAssets()).origin};
    const a=validate(input);
    const {files,info}=a;
    switch(input.action){
      case 'dependencies':return {files:require('./data-vendor').resources(files)===files?{}:require('./data-vendor').vendor()};
      case 'zip':return {zip:zip(require('./data-vendor').resources(files))};
      case 'html':
      case 'preview':{
        if(input.action==='html'&&info.kind==='applet'&&['page','web'].includes(a.target))return {html:standalone(a)};
        if(info.kind!=='browser')throw Error('Choose an index.html website');
        const html=await site(files,input.action==='preview');
        return input.action==='html'?{html}:{url:(await getAssets()).publish(preview(html,input.actions,files['app.js'],input.gallery),input.task==='data'&&!input.actions)};
      }
      case 'run':{
        if(mode!=='sandbox')throw Error('Open the Docker workspace to run this artifact');
        const result=await execute(a,input,signal);
        if(info.kind==='http'&&result.status===0){
          const html=result.stdout.split('\n').slice(1).join('\n');
          if(/^\s*</.test(html))result.url=(await getAssets()).publish(preview(html));
        }
        return result;
      }
      case 'fork':{
        if(input.name&&library&&input.target&&input.task){
          const types=require('./project-types');
          const runtime=types.runtime(input.target,input.task,input.spec,input.shell);
          const tools=await types.prepare('workspace',{runtime});
          tools.project.replace(files);
          const fresh=new Session({tools,model});
          fresh.environment=input.target==='docker'?'docker':'browser';
          library.attach(fresh,input.name);
          return {project:fresh.name};
        }
        if(info.kind==='applet'){
          const {editors}=resources;
          if(!editors.has(model))editors.set(model,require('./applet-web').studio({model}));
          const app=await editors.get(model);
          return {url:app.draft({target:a.target,task:a.task,files,spec:a.spec})};
        }
        if(!library||!info.stack)throw Error('Use Download source for this file layout');
        const tools=await require('./tools').toolbox({mode:'workspace',template:info.id,stack:info.stack});
        tools.project.replace(files);
        const fresh=new Session({tools,model});
        fresh.environment=mode==='sandbox'?'docker':'edit';
        library.attach(fresh,input.name);
        return {project:fresh.name};
      }
      default:throw Error('Unknown artifact action');
    }
  }
  return {handle,resources,close(){for(const app of [resources.assets,...resources.editors.values()])app?.then(s=>s.close()).catch(()=>{})}};
}
module.exports={validate,zip,execute,serviceFor};
