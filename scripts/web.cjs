'use strict';
const {parseArgs}=require('node:util');
const {LocalModel}=require('../src/spud/model');
const {browserLibrary,browserRouter}=require('../src/spud/applet-web');
function options(args){
  const {values:v}=parseArgs({args,options:{
    'no-browser':{type:'boolean'},endpoint:{type:'string'},provider:{type:'string',default:'local'},
    model:{type:'string'},mode:{type:'string',default:'browser'}
  }});
  if(v.mode!=='browser')throw Error('Only browser projects are supported.');
  if(!['local','openrouter'].includes(v.provider))throw Error('Choose local or openrouter.');
  return {...v,endpoint:v.endpoint||process.env.SPUD_ENDPOINT||process.env.SMALLCODE_BASE_URL||'http://127.0.0.1:18800/v1'};
}
async function start(args){
  const v=options(args);
  const router=new (require('../src/spud/router').Router)();
  const model=v.provider==='openrouter'?browserRouter(router,v.model):args.some(x=>/^--(?:endpoint|model)(?:=|$)/.test(x))?new LocalModel(v.endpoint,v.model):await require('../src/spud/discovery').initial();
  const launch=v['no-browser']||process.env.CI?undefined:require('../src/spud/browser').openBrowser;
  const app=await browserLibrary({model,launch,router});
  if(launch)launch(app.url).catch(()=>console.warn('Use the launch link above.'));
  return app;
}
if(require.main===module)start(process.argv.slice(2)).then(app=>{
  console.log('Open '+app.url);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close());
}).catch(error=>{console.error(error.message);process.exitCode=1});
module.exports={start,options};
