'use strict';
// Installed only in gallery frames. No provider, filesystem or model calls.
window.sample=(()=>{
  const params=new URLSearchParams(location.search);
  const model='garden/seed-3b',at=Date.UTC(2026,4,12,16);
  const files={'index.html':'<h1>Trip budget</h1>','style.css':'h1 { color: navy }','src/total.js':'export const total = values => values.reduce((a,b)=>a+b,0)'};
  const events=[
    {kind:'task',text:'Add up the costs of a trip.'},
    {kind:'tool',name:'read_file',target:'index.html',ok:true},
    {kind:'tool',name:'patch',target:'index.html',ok:false,issue:'Missing patch anchor',text:'No matching text.'},
    {kind:'tool',name:'write_file',target:'src/total.js',ok:true,changed:true,content:files['src/total.js']},
    {kind:'answer',text:'Added a function to total the costs.'},
    {kind:'usage',output:42,decodeTps:14,elapsedMs:3000},
    {kind:'stop',reason:'answered'}
  ].map((e,i)=>({...e,seq:i+1,at:at+1200*i}));
  const rows=[model,'orchard/pear-7b','garden/leaf-1b'].flatMap((name,i)=>['kiosk','reader'].map((app,j)=>({
    id:'example-'+i+j,recording:'example-'+i+j,source:'My runs',model:name,app,provider:'local',stage:'guided',mode:'guided',score:9-i-j,
    elapsedMs:8000+i*900,order:at,revision:'a0123456',rubric:'v1',toolCalls:3,stopReason:'answered',
    status:'finished',cost:.005*(3-i),started:at,events
  })));
  // Supply repeat runs and a second harness revision for paired reports.
  const first=rows[0];
  if(location.hash.includes('evidence=websites'))for(const score of [9,5])rows.push({
    ...first,id:'site-'+score,recording:'site-'+score,app:'office-desk-counter',stage:'applet',
    mode:'applet',target:'site',hasArtifact:true,evidence:'full',score
  });
  if(!params.has('single'))rows.push({...first,id:'repeat',recording:'repeat',score:8},{...first,id:'earlier',recording:'earlier',revision:'90123456',score:6,started:at-86400000,order:at-86400000});
  if(location.hash.startsWith('#/analytics/shells'))rows.push({...first,id:'example-shell',recording:'example-shell',app:'shell-bash'});
  const state={name:params.has('empty')?'':'Trip',active:1,threads:[{id:1,title:'Totals',count:events.length},{id:2,title:'Receipts',count:0}],
    available:['read_file','write_file'],strategy:'guided',agent:true,scripts:true,investigate:true,mode:'browser',environment:'browser',
    library:true,router:{ready:true,source:'system keychain'},model,provider:'local',endpoint:'http://127.0.0.1:11434/v1',localEndpoint:'http://127.0.0.1:11434/v1',
    files:Object.keys(files),hasEvents:true,hasArtifact:true,sessionLinks:true,
    profiles:{canTune:true,items:[{id:'small',name:'Short replies',scope:'sampling'}],sample:'small',startup:{shell:'tools'},effective:{sampling:{temperature:0.3},shell:'tools'}}};
  if(params.has('empty'))Object.assign(state,{serverMode:'workspace',mode:'browser',environment:'browser',tempId:'example',
    threads:undefined,active:undefined,files:[],hasEvents:false,hasWork:false,hasArtifact:false});
  const artifact={name:'Trip',files,template:'browser',model};
  const record={title:'Travel budget',events,artifact};
  const spec={prompt:'Double the input.',examples:[[2,4],[7,14]]};
  const types=[{id:'applet-web',title:'JavaScript function',language:'JavaScript',environment:'In browser',env:'browser',
    target:'web',available:true,description:'Transform JSON inputs into outputs.',files:{'app.js':'function main(input) { return input }'},spec,
    tools:'File tools',checks:'Public examples',export:'Project files'},
    {id:'python-cli',title:'Python command line',language:'Python',environment:'Archived project',env:'sandbox',description:'Read arguments and print a result.',
      available:false,editable:true,files:{'main.py':'print("Hello")'},tools:'Bash',checks:'pytest',export:'Source ZIP'}];
  function respond(path,data){
    switch(path){
      case 'bootstrap':return {prefix:'/fixture/'};
      case 'about':return {licenses:{SpudCode:'Sample license text.'}};
      case 'state':return {...state,events:params.has('empty')?[]:events.filter(e=>e.seq>(data.after||0))};
      case 'project':case 'snapshot':return data.name==='Modules'?
        {...state,...artifact,name:'Modules',template:'applet-modular',runtime:{task:'modular',target:'site'},options:{browser:{cost:0.1,checks:'["add","!result=1"]'}}}:
        {...state,...artifact,runtime:{task:'custom',spec}};
      case 'auto-tune':return params.get('tuning')==='finished'?{
        state:'finished',id:'fixture',goal:'quality',count:5,rows:Array(14).fill({valid:true}),spent:0,winner:1,
        message:'Candidate 2 beat the baseline on the selected objective.',
        validation:[{i:1,points:16,cell:{editingMode:'whole-files',shell:'auto',temperature:0.2}},
          {i:0,points:10,cell:{editingMode:'tools',shell:'auto',every:3,adaptive:true,hints:true}}]
      }:{};
      case 'read':return {content:files[data.path]};
      case 'projects':return {items:[{...artifact,updated:at,environment:'browser'}]};
      case 'gallery':return data.app?{files,target:'site',task:'data'}:{
        items:[{id:'office-expense-cleaner',title:'Expense report cleaner',description:'Find duplicates in a spreadsheet.',sample:'ID,Amount\\n1,20',total:9}],
        rows:[{app:'office-expense-cleaner',model,provider:'local',score:9,status:'finished',id:'sample'}]};
      case 'office-tasks':return {items:[
        {id:'office-expense-cleaner',task:'office-data',target:'site',title:'Level 1 · Expense report cleaner',brief:'Remove duplicate expense IDs and total the rows.',sample:'ID,Amount\nR1,25'},
        {id:'office-desk-counter',task:'office-sites',target:'site',title:'Level 1 · desk counter'},
        {id:'office-shift-planner',task:'office-sites',target:'site',title:'Level 5 · shift planner'},
        {id:'office-cash-low',task:'office-functions',target:'web',title:'Level 1 · cash low'}
      ]};
      case 'project-types':case 'templates':return {items:types};
      case 'jobs':return {items:[]};
      case 'recover':return {level:'session',environment:'browser',model};
      case 'transcript':return record;
      case 'recent':return {sessions:[{...state,title:'Trip',count:7,at}],attempts:rows.map(r=>({...r,at}))};
      case 'runs':case 'analytics':return {rows};
      case 'bench-pack':return [];
      case 'benchmark':return rows.find(r=>r.id===data.id);
      case 'milestones':return {rows:rows.map(r=>({...r,...milestones.measure(r)}))};
      case 'tool-metrics':return {rows:rows.map(r=>({...r,calls:[{tool:'bash',family:'Python',ok:true}]}))};
      case 'discovery':return {services:[{endpoint:state.endpoint,kind:'Ollama',ids:[model],count:1,loaded:[model]}]};
      case 'status':return {services:[{id:'ollama',endpoint:state.endpoint,count:1,model},{id:'llama',endpoint:'http://127.0.0.1:8080/v1',count:null}]};
      case 'info':return {...state,local:true};
      case 'model-setup':return {models:[{id:'pear',name:'Pear Instruct',size:2100000000,parts:1,ram:'4 GB free',repo:'example/pear'}],
        tools:{python:true,curl:true,powershell:true,llama:true,ollama:true},
        job:data.action==='start'?{id:'pear',message:'Verified and saved.',file:'models/pear.gguf',
          ready:data.target==='ollama'?{provider:'local',endpoint:'http://127.0.0.1:11434/v1',id:'orchard/pear-7b'}:null}:null};
      case 'models':case 'provider-models':if(data.provider==='openrouter')return {ids:['orchard/pear','orchard/apple'],picks:[{id:'orchard/pear',label:'Pear',reason:'10/10 websites passed'}]};
        return {ids:params.has('unavailable')?[]:[model,'orchard/pear-7b']};
      case 'artifact':if(data.action==='review')return {blocked:false,findings:[]};
        if(data.action==='preview')return {url:'/sample-site.html'};
    }
    throw Error('This example only previews the interface. Changes stay disabled.');
  }
  if(location.pathname.endsWith('/demo-fixture.html')){
    window.datasetSpud={durations:window.tourDurations,results:{'baseline-8':{site:'data:text/html,Example'},'kiosk-10':{},'baseline-0':{},'dating-24':{}},runs:['baseline-8','kiosk-10','baseline-0','dating-24'].map((id,i)=>({
      ...rows[i],id,status:'recorded',events:events.map(e=>({...e,at:e.at-at}))
    }))};
    window.SpudDemo=async(path,data)=>respond(path,data);
  }
  window.fetch=async(path,init={})=>{
    try{return Response.json(respond(String(path).split('/').at(-1),JSON.parse(init.body||'{}')))}
    catch(e){return Response.json({error:e.message},{status:400})}
  };
  return {params,state,artifact,events,record,rows};
})();
