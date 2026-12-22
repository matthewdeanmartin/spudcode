'use strict';
// Each isolated story gets its own Vue tree and deterministic server responses.
(()=>{
  const {params,state,artifact,record,events,rows}=window.sample;
  prefix='/fixture/';
  context.value=state;
  destination.value=routes.parse('#/projects/Trip',false);
  const active=ref('index.html'),search=ref(''),open=ref(false),full=ref(false);
  const dialog=(type,props,label)=>open.value?h(type,{...props,onClose:()=>open.value=false}):button(label,()=>open.value=true);
  const samples={
    ToolMenus:()=>[h('h2','Meeting calculator'),appletResults(rows.map((r,i)=>({...r,shell:i%2?'bash':'tools'})),appletCatalog[0].id)],
    Reconnect:()=>{disconnected.value='The launch link has expired.';return reconnect()},
    ModelDownload:()=>h(ModelDownload),
    ProviderPicker:()=>h(ProviderPicker,{state,mode:'settings'}),
    ProfilePicker:()=>h(ProfilePicker,{scope:'sampling'}),
    SaveRecording:()=>dialog(SaveRecording,{record},'Save to project'),
    SaveWork:()=>h(SaveWork,{state:{...state,name:'',canSave:true,tempId:'example'}}),
    Inspector:()=>dialog(Inspector,{data:record},'Open X-ray'),
    SessionActions:()=>h(SessionActions,{state}),
    ProjectSummary:()=>h(ProjectSummary),
    NewProject:()=>h(NewProject),
    ArtifactPanel:()=>h(ArtifactPanel,{artifact}),
    Source:()=>h('div',{class:'explorer'},[fileTree(Object.keys(artifact.files),active.value,x=>active.value=x),
      h('div',{class:'source'},[h('strong',active.value),...sourceView(active.value,artifact.files[active.value],search)])]),
    Transcript:()=>[density(full),...transcriptRows(events,full.value)],
    Tooltip:()=>infoTip('About example data','These fictional results stay in the gallery.'),
    Progress:()=>{
      const at=Date.now()-60000,edit=(n,added)=>({kind:'change',at:at+n,files:[{path:'app.js'}],diff:'Changed app.js @ 1\n- old\n'+'+ new\n'.repeat(added)});
      const events=[{kind:'attempt',attempt:1,at},{kind:'input',at},{kind:'response',at:at+20000,ms:20000},{kind:'usage',at:at+20000,ms:20000,output:300},edit(20100,42),
        {kind:'tool',name:'run_tests',ok:false,at:at+21000},{kind:'grade',at:at+22000,score:7,total:9,failed:['Rounding','Zero miles']},
        {kind:'attempt',attempt:2,at:at+30000},{kind:'input',at:at+40000}];
      return h('div',[progressStrip(events,{limit:16000,busy:true,live:{tokens:120,first:at+42000,at:at+52000,target:'app.js'}}),attemptStrip(events.slice(0,-1),{limitMs:300000})]);
    },
    Timing:()=>timingStrip({ms:3000,calls:1,tokens:42,timed:3000,lastRate:14},false),
    ReportTable:()=>reportTable('Recorded outcomes',['Model','Checks','Time'],rows.slice(0,4).map(r=>[r.model,r.score+'/9',r.elapsedMs+' ms'])),
    ToolReport:()=>h(ToolReport,{attempts:rows}),
    CapabilityCharts:()=>h(CapabilityCharts,{attempts:rows,timing:params.has('timing')},()=>h('strong','All attempts')),
    MilestoneReport:()=>h(MilestoneReport,{attempts:rows}),
    replay:()=>[h('h2','Selected run'),h(window.replay,{run:rows[0]})],
    Viewer:()=>h('div',{class:'sessionViewer',onVnodeMounted:v=>renderViewer(v.el,record,sessionTrace)}),
    Offline:()=>h('iframe',{title:'Standalone replay',srcdoc:sessionSite(record),style:'width:100%;height:85vh;border:none'})
  };
  const id=params.get('component');
  createApp({setup(){return ()=>['ProjectSummary','NewProject','Reconnect'].includes(id)?samples[id]():
    panel(params.get('title'),[h('div',{class:/Report|Charts/.test(id)?'analytics':''},samples[id]())])}}).mount('#canvas');
})();
