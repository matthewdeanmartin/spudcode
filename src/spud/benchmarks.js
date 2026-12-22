'use strict';
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {randomUUID}=require('node:crypto');
const {LocalModel}=require('./model');
const run=(...args)=>require('../../bench/spud').run(...args);
const {metadata,summary}=require('./metrics');
class Benchmarks{
  constructor(root=path.join(os.homedir(),'.spudcode','runs'),runner=run){
    this.root=root;this.runner=runner;
  }
  list(){
    const rows=[];
    if(this.workers){for(const w of this.workers.values())rows.push(summary(w.current))}
    else if(this.active)rows.push(summary(this.current));
    if(fs.existsSync(this.root))for(const file of fs.readdirSync(this.root)){
      if(!/^[a-f0-9-]{36}\.summary\.json$/.test(file))continue;
      try{
        const data=JSON.parse(fs.readFileSync(path.join(this.root,file),'utf8'));
        if(data.id!==file.split('.')[0])continue;
        if(!fs.existsSync(path.join(this.root,data.id+'.json'))){delete data.evidence;data.hasArtifact=false}
        else if(data.mode==='hunt'||data.hasArtifact==null||data.mode==='applet'&&!data.target||data.score===0&&!data.outcome)Object.assign(data,summary(this.read(data.id)));
        else if(!data.evidence)data.evidence=summary(this.read(data.id)).evidence;
        rows.push(summary(data));
      }catch{}
    }
    return rows.sort((a,b)=>b.started-a.started);
  }
  read(id){
    if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Unknown run');
    if(this.workers?.has(id))return this.workers.get(id).current;
    if(this.current?.id===id)return this.current;
    return require('../../bench/provider').account(require('../../bench/hunt').corrected(JSON.parse(fs.readFileSync(path.join(this.root,id+'.json'),'utf8'))));
  }
  start(endpoint,{model,app,mode,seconds,tokens,profile,studio,batch,initial,repairNote,profileId,sampleId,workflow='guided',editingMode='tools',campaign='',variant='a',shell=process.env.SPUD_SHELL||'auto'},selected,guard){
    if(this.active)throw Error('Benchmark busy');
    if(typeof campaign!=='string'||campaign.length>80||/[\x00-\x1f]/.test(campaign))throw Error('Use a campaign name up to 80 characters');
    campaign=campaign.trim()||undefined;
    const defs=require('../../bench/shells').definitions;
    const hunts=require('../../bench/hunt').definitions;
    const hunt=Object.hasOwn(hunts,app),snippet=hunt||Object.hasOwn(defs,app);
    const office=require('../../bench/office/web/catalog').catalog.find(a=>a.id===app);
    const {strategy}=require('../../bench/browser-workflow').select(workflow);
    if(strategy==='agent'&&['bash','probes'].includes(shell))throw Error('The bounded agent uses file tools only.');
    const applet=studio||office||require('../../ui/applets').catalog.find(a=>a.id===app);
    const suiteStarter=mode==='template'&&['dating','kiosk','password','reader'].includes(app);
    if(editingMode!=='tools'&&(!(office||suiteStarter)||editingMode!=='whole-files'))throw Error('Choose a supported editing mode.');
    // New runs stop at an output token limit, which is fair to slow computers. The
    // time limit then only catches hangs. Runs without a token limit keep the old times.
    const budget=require('./token-budget');
    if(tokens!=null){budget.check(tokens);seconds=budget.guard(selected?.provider)}
    const limit=tokens!=null?seconds:applet?.target==='site'?(selected?.provider==='openrouter'?300:1800):150;
    if(applet&&(!['tools','bash','probes','ui','vision'].includes(shell)||['ui','vision'].includes(shell)&&applet.target!=='page'||shell==='probes'&&applet.target==='docker'||mode!=='applet'||seconds>limit))throw Error('Choose a supported applet tool menu and up to '+limit+' seconds');
    if(profile&&!snippet&&!applet)shell=profile.shell;
    if(hunt){
      if(!['a','b'].includes(variant))throw Error('Choose hunt layout A or B');
      mode='hunt';shell=hunts[app];
    }
    else if(snippet){mode='shell';shell=defs[app][0]}
    if(!applet)require('./shells').select(shell,'python');
    if(!applet&&!snippet&&(!['dating','kiosk','password','reader'].includes(app)||!['agent','guided','template','tdd'].includes(mode))||
       !Number.isInteger(seconds)||seconds<1||seconds>(tokens!=null?limit:snippet?480:applet?limit:766)||!model||typeof model!=='string')throw Error('Invalid benchmark selection');
    let client=selected?.provider==='openrouter'?selected.forModel(model):new LocalModel(endpoint,model);
    if(guard)client=guard(client);
    fs.mkdirSync(this.root,{recursive:true,mode:0o700});
    const id=randomUUID(),controller=new AbortController();
    this.active=controller;this.queue=null;
    const r=this.current={...metadata(),schemaVersion:2,workflow,batch,profileId:profile?.id||profileId,sampleId,localEndpoint:client.provider==='openrouter'?undefined:client.endpoint,benchName:studio?.name,editingMode,campaign,provider:client.provider||'local',id,model,app,mode,shell,seconds,...(tokens!=null?{tokenLimit:tokens}:{}),started:Date.now(),status:'running',events:[]};
    this.done=this.runner(client,e=>r.events.push(e),app,{provider:client.provider||'local',record:true,mode,shell,profile,variant,workflow,studio,initial,repairNote,editingMode,budgetMs:seconds*1000,tokenLimit:tokens,update:patch=>Object.assign(r,patch),signal:controller.signal})
      .then(out=>{
        if(controller.signal.aborted)throw Error('Cancelled');
        Object.assign(r,out,{status:'finished'});
      }).catch(e=>{
        Object.assign(r,{status:controller.signal.aborted?'cancelled':'error',stopReason:e.message,elapsedMs:Date.now()-r.started});
      }).finally(()=>{
        delete r.live;
        try{
          for(const [ext,data] of [['.json',r],['.summary.json',summary(r)]])
            fs.writeFileSync(path.join(this.root,id+ext),JSON.stringify(data),{mode:0o600,flag:'wx'});
        }catch(e){r.status='save error';r.stopReason=e.message}
        this.active=null;
      });
    return {id};
  }
  cancelAttempt(id,index){
    const row=this.queue?.rows[index];
    if(this.queue?.id!==id||!row||!Number.isInteger(index))throw Error('Queue changed.');
    if(row.status==='queued')row.status='cancelled';
    else if(row.status==='running')this.workers?.get(row.run)?.cancel();
  }
  cancel(){this.active?.abort()}
}
module.exports={Benchmarks};
