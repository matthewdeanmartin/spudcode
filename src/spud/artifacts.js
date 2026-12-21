'use strict';
const {Project}=require('./project');
const {describe}=require('../../ui/artifact');
const {site,preview,standalone}=require('./artifact-site');
const {zipSync,strToU8}=require('fflate');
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
// Preserve live frames and draft URLs across development reloads. Recreate the
// request handler so changes to validation and exporters also take effect.
function serviceFor(parent,resources={editors:new Map()}){
  const getAssets=()=>resources.assets??=require('./applet-assets').runner(parent());
  async function handle(input,{library,model}){
    if(input.action==='runtime')return {origin:(await getAssets()).origin};
    const a=validate(input);
    const {files,info}=a;
    switch(input.action){
      case 'review':return require('./static-review').scan(files);
      case 'publish':{
        const report=require('./static-review').scan(files);
        if(report.blocked)throw Error('Remove flagged credentials or data before publishing.');
        if(report.findings.length&&!input.reviewed)throw Error('Review static findings before exporting.');
        const html=info.kind==='browser'?await site(files):['page','web'].includes(a.target)?standalone(a):null;
        if(!html)throw Error('Choose a website or JavaScript app.');
        return {zip:zip({'index.html':html,'runtime.json':JSON.stringify({version:1,entry:'./index.html',runtime:'browser',assets:'inline',licenses:'Bundled library notices are embedded in index.html.'},null,2)})};
      }
      case 'dependencies':return {files:Object.fromEntries(Object.entries(require('./data-vendor').resources(files)).filter(([key])=>!Object.hasOwn(files,key)))};
      case 'python-site':{
        if(a.target!=='python')throw Error('Choose a browser Python project.');
        return {zip:require('./python-export')(a)};
      }
      case 'zip':return {zip:zip(require('./data-vendor').resources(files))};
      case 'html':
      case 'preview':{
        if(input.action==='html'&&info.kind==='applet'&&['page','web'].includes(a.target))return {html:standalone(a)};
        if(info.kind!=='browser')throw Error('Choose an index.html website');
        const html=await site(files,input.action==='preview');
        return input.action==='html'?{html}:{url:(await getAssets()).publish(preview(html,input.actions,files['app.js'],input.gallery),input.task==='data'&&!input.actions)};
      }
      case 'run':throw Error('Host execution retired. Use a browser project.');
      case 'fork':{
        if(info.kind==='applet'&&!input.name&&a.target!=='wasm'){
          const {editors}=resources;
          if(!editors.has(model))editors.set(model,require('./applet-web').studio({model}));
          const app=await editors.get(model);
          return {url:app.draft({target:a.target,task:a.task,files,spec:a.spec})};
        }
        if(!library||!input.name)throw Error('Choose a project name.');
        const types=require('./project-types');
        let data;
        if(info.kind==='browser'&&input.target!=='site'){
          data=require('./legacy-import').conversion({template:'browser',files});
        }else if(info.kind==='browser'||info.kind==='applet'&&a.target!=='wasm'){
          const shell=['ui','vision'].includes(input.shell)?input.shell:'tools';
          const runtime=types.runtime(input.target,input.task,input.spec,shell);
          data={runtime,files};
        }
        if(!data)throw Error('Use Download source ZIP for this archived layout.');
        const tools=await types.prepare('workspace',data);
        tools.project.replace(data.files);
        const fresh=new Session({tools,model});
        fresh.environment='browser';
        library.attach(fresh,input.name);
        return {project:fresh.name};
      }
      default:throw Error('Unknown artifact action');
    }
  }
  return {handle,resources,close(){for(const app of [resources.assets,...resources.editors.values()])app?.then(s=>s.close()).catch(()=>{})}};
}
module.exports={validate,zip,serviceFor};
