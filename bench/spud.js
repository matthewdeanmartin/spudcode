'use strict';
// One model, one creation pass. The private grader
// first sees the source after the session has returned.
async function run(model,sink=()=>{},app='dating',options={}){
  const {retryBusy,account}=require('./provider');
  if(model.provider==='openrouter')model=retryBusy(Object.create(model),undefined,app.startsWith('hunt-'));
  const {update,tokenLimit}=options;
  if(update&&model.provider!=='openrouter'){
    model=Object.create(model);
    model.onProgress=live=>update({live});
  }
  if(!tokenLimit)return account(await attempt(model,sink,app,options));
  model=require('../src/spud/token-budget').budget(model,tokenLimit);
  const result=await attempt(model,sink,app,options),{used,estimated}=model.tokenBudget;
  return account({...result,tokenLimit,outputTokens:used,...(estimated?{tokensEstimated:true}:{})});
}
async function attempt(model,sink,app,options){
  if(options.studio)return require('./studio-run').run(model,sink,options);
  const office=require('./office/web/catalog').find(app);
  if(options.profile===undefined){
    const profile=new (require('../src/spud/tuning').Presets)().recommend(model.id,model.provider||'local',model.endpoint,office?.journey||office?.data?'site':undefined);
    if(profile)options={...options,profile,...(!options.editingMode&&(office||options.mode==='template')?{editingMode:profile.editingMode}:{})};
  }
  if(office)return require('./office/web/run').single(office,model,sink,options);
  const applet=require('../ui/applets').catalog.find(a=>a.id===app);
  if(applet&&!['docker','wasm'].includes(applet.target))return require('./applets').single(applet,model,sink,options);
  if(app==='hunt-tools')return require('./hunt').run(model,sink,app,options);
  throw Error('Retired benchmark. Choose a browser applet.');
}
module.exports={run};
