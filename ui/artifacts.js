'use strict';
function downloadArtifact(name,content,type){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([content],{type}));
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
const ArtifactPanel={props:['artifact','filesView','preview','gallery'],setup(props){
  // Files uses a reactive project. Worker messages require plain snapshot data.
  const a=Vue.toRaw(props.artifact),info=Artifact.describe(a),{kind,entry,id,stack}=info;
  const names=Object.keys(a.files).sort(),file=ref(entry),search=ref('');
  const site=kind==='browser',page=kind==='applet'&&a.target==='page',web=kind==='applet'&&['web','typescript'].includes(a.target);
  const python=kind==='cli'&&stack==='python',local=site||kind==='applet';
  const docker=()=>context.value.mode==='sandbox';
  const runtime=ref(local||python&&!docker()?'browser':'docker');
  const title=[a.name||a.app||a.task||id||'artifact',a.model,typeof a.id==='string'&&a.id.slice(-8)].filter(Boolean).join('-').replace(/[^\w-]+/g,'-');
  const dialog=ref(''),name=ref(''),error=ref(''),message=ref(''),output=ref(''),busy=ref(false);
  const mount=ref(),width=ref('100%'),show=ref(false),running=ref(false);
  const params=ref('[]'),input=ref(kind==='http'?'/':id==='powershell'?'{}':'');
  let sample;
  if(kind==='function'||kind==='applet'){
    try{
      sample=Applets.create(a.task,a.target,undefined,a.spec).examples[0];
      input.value=JSON.stringify(sample[0]);
    }
    catch(e){error.value=e.message}
  }
  const tutorial={
    meeting:[['People',6],['Minutes',30],['Hourly rate in cents',8000]],
    firstdate:[['Flowers',1],['Chocolates',0]],
    dating:[['Weights','1 0 0 0 0'],['Guesses, one pair per line','1 0\n9 0',true]],
    reader:[['Text','A\nB',true],['Page',2],['Page size',1],['Save bookmark','home'],['Load bookmark','']],
    password:[['Length',16],['Character classes','lower,upper,digit,symbol'],['Exclude','']],
    kiosk:[['Post title','Welcome'],['Post body','Hello',true]]
  }[a.task];
  const values=ref(tutorial?.map(row=>row[1]));
  let previous;
  function useFields(){
    const v=values.value;
    const examples={meeting:v,firstdate:v,dating:v.join('\n'),
      reader:{text:v[0],page:v[1],size:v[2],save:v[3]||undefined,load:v[4]||undefined,bookmarks:previous?.bookmarks||{}},
      password:{length:v[0],classes:v[1],exclude:v[2]},
      kiosk:{posts:Array.isArray(previous)?previous:[],action:['post',v[0],v[1]]}};
    input.value=JSON.stringify(examples[a.task]);
    return run();
  }
  const data={files:a.files,template:a.template,target:a.target,task:a.task,spec:a.spec,shell:a.shell};
  const recording=ref(false),steps=ref(''),replaying=ref(false);
  function record(value){
    const frame=mount.value?.firstElementChild;
    recording.value=value;
    frame?.contentWindow?.postMessage({recordSteps:value},'*');
    if(value)steps.value='[]';
  }
  async function replay(){
    const controller=new AbortController();
    replaying.value=true;error.value=output.value='';
    try{
      const result=await checkWebsite(data.files,controller.signal,JSON.parse(steps.value),a);
      if(!result.ok)throw Error(result.text);
      output.value=result.text;
    }catch(e){error.value=e.message}finally{replaying.value=false}
  }
  let runner,operation;
  function stop(){
    recording.value=false;operation?.abort();operation=null;
    runner?.close();runner=null;
    mount.value?.replaceChildren();
    running.value=show.value=busy.value=false;
    output.value=message.value='';
  }
  function diagnostic(e){
    const frame=mount.value?.firstElementChild;
    if(frame&&e.source===frame.contentWindow&&recording.value&&typeof e.data?.step==='string'){
      const list=JSON.parse(steps.value);
      if(list.length<24)steps.value=JSON.stringify([...list,e.data.step.slice(0,300)],null,2);
      if(list.length>=23)record(false);
    }
    if(frame&&e.source===frame.contentWindow&&typeof e.data?.previewError==='string')
      error.value=e.data.previewError.slice(0,500);
  }
  onMounted(()=>{
    window.addEventListener('message',diagnostic);
    if(props.preview&&(site||page))run();
  });
  onUnmounted(()=>{window.removeEventListener('message',diagnostic);stop()});
  function frame(url){
    const el=document.createElement('iframe');
    el.title='Website preview';
    el.setAttribute('sandbox',a.task==='data'?'allow-scripts allow-downloads':'allow-scripts');
    el.referrerPolicy='no-referrer';
    el.src=url;
    mount.value.append(el);
    show.value=true;
  }
  async function run(){
    stop();
    const controller=operation=new AbortController(),signal=controller.signal;
    error.value='';
    busy.value=running.value=true;
    try{
      const argv=kind==='cli'&&!['powershell','sqlite'].includes(id)?JSON.parse(params.value):[];
      if(!Array.isArray(argv)||argv.some(v=>typeof v!=='string'))throw Error('Arguments must be a JSON array of strings.');
      if(site){
        const {url}=await request(prefix+'artifact',{...data,files:await emittedFiles(data.files,signal),action:'preview',gallery:props.gallery?.id},null,signal);
        signal.throwIfAborted();
        frame(url);
      }else if(runtime.value==='browser'){
        const {origin}=await api('artifact',{action:'runtime'});
        signal.throwIfAborted();
        const client=await appletRunner(origin,m=>{
          message.value=m.ms+' ms · '+Math.round(m.transfer/1024)+' KiB transferred';
        },mount.value);
        if(signal.aborted){client.close();return}
        runner=client;
        const display=web&&!!a.files['index.html'];
        if(page||display){client.frame.title=page?'Meeting form':'App introduction';client.frame.hidden=false;show.value=true}
        const job=python?{target:'python-cli',entry,files:a.files,argv,stdin:input.value}:
          {target:a.target,display,source:a.files[entry],files:a.files,initial:page?sample?.[0]:undefined,inputs:page?[]:[JSON.parse(input.value)]};
        const result=await runner.execute(job,signal);
        if(!page&&tutorial)previous=result[0];
        if(!page)output.value=python?result||'No output':JSON.stringify(result[0],null,2)??'No return value';
      }else{
        const r=await request(prefix+'artifact',{...data,action:'run',stdin:input.value,argv},null,signal);
        signal.throwIfAborted();
        if(r.url)frame(r.url);
        output.value=r.stdout||'No output';
        message.value='Exit '+r.status;
        error.value=[r.error,r.stderr].filter(Boolean).join('\n');
      }
    }catch(e){if(!signal.aborted)error.value=e.message}
    finally{
      if(!signal.aborted){
        busy.value=false;
        if(!show.value){runner?.close();runner=null;running.value=false}
      }
    }
  }
  const review=ref(null);
  async function reviewExport(){
    try{
      review.value=await api('artifact',{...data,files:await emittedFiles(data.files),target:data.target==='typescript'?'web':data.target,action:'review'});
      dialog.value='export';
    }catch(e){error.value=e.message}
  }
  async function save(action){
    error.value=message.value='';
    try{
      if(action==='folder')message.value='Exported to '+await exportTree(a);
      else{
        const compile=action==='html'||action==='publish';
        const prepared=compile?{...data,files:await emittedFiles(data.files),target:data.target==='typescript'?'web':data.target}:data;
        const r=await api('artifact',{...prepared,action,reviewed:!!review.value,name:dialog.value==='fork'?name.value.trim():undefined});
        if(['zip','publish','python-site'].includes(action))downloadArtifact(title+(action==='publish'?'-site':'')+'.zip',Uint8Array.from(atob(r.zip),c=>c.charCodeAt(0)),'application/zip');
        if(action==='html')downloadArtifact(title+'.html',r.html,'text/html;charset=utf-8');
        if(r.project)go('projects/'+encodeURIComponent(r.project));
        if(r.url)location.assign(r.url);
      }
      dialog.value='';
    }catch(e){if(e.name!=='AbortError')error.value=e.message}
  }
  function pick(label,state,values){
    return h('label',[label+' ',formControl('select',{value:state.value,onChange:e=>{state.value=e.target.value;if(state===runtime)stop()}},
      values.map(([value,title])=>h('option',{value},title)))]);
  }
  const field=(label,state,multi=false)=>h('label',[label,formControl(multi?'textarea':'input',{rows:3,value:state.value,onInput:e=>state.value=e.target.value})]);
  return ()=>{
    const missing=runtime.value==='browser'&&context.value.extras?.[python?'python':a.target]===false;
    const available=!missing&&(runtime.value==='browser'||docker());
    return h('section',{class:['artifact',{fileView:props.filesView}],'aria-label':'Artifact'},[
      toolPanel('artifactTools',[
      props.gallery?null:props.filesView?[h('strong',info.title),h('span',names.length+(names.length===1?' file':' files'))]:
      h('div',{class:'artifactRow'},[h('strong',info.title),h('span',[a.origin||'Current project',a.model,a.execution&&'Agent environment · '+a.execution,Number.isFinite(a.score)&&a.score+'/9',Number.isFinite(a.cost)&&'$'+a.cost.toFixed(4),
        a.at&&new Date(a.at).toLocaleString(),names.length+(names.length===1?' file':' files')].filter(Boolean).join(' · '))]),
      a.starter?h('span',['Unchanged starter ',infoTip('About unchanged starter',site&&!['form','data'].includes(a.task)?'A blank page is expected until the app adds content.':'This run kept the original files.')]):null,
      a.task==='meeting'?h('p','Meeting calculator · People, minutes and hourly rate in cents. The result is in cents.'):null,
      kind==='source'?h('p','No runner is registered for this layout. You can read or download the source.'):
        h('div',{class:'artifactRow'},[
          python&&docker()?pick('Run in',runtime,[['docker','Docker · Linux'],['browser','Browser · Pyodide']]):
            h('span','Runs in '+(runtime.value==='browser'?(python?'browser · Pyodide':'browser'):'Docker · Linux')),
          available?button(busy.value?'Running…':props.gallery?(props.gallery.sample?'Load example data':'Reset example'):show.value&&(site||page)?'Restart preview':site||page?'Preview website':kind==='http'?'Send GET':'Run artifact',run,busy.value):
            h('span',missing?'To run this artifact, restart with make web or npm run web.':'Execution disabled. Open a Docker workspace to run this project.'),
          props.gallery?.sample?button('Download example CSV',()=>downloadArtifact(props.gallery.id+'.csv',props.gallery.sample,'text/csv'),false,'usa-button--unstyled'):null,
          running.value?button('Stop',stop,false,'usa-button--outline'):null,
          show.value&&!props.gallery?pick('Width',width,[['100%','Desktop'],['768px','Tablet'],['375px','Phone']]):null
        ]),
      h('div',{class:'artifactRow'},[
        a.target==='python'?button('Download browser app ZIP',()=>save('python-site')):button('Download source ZIP',()=>save('zip'),false,'usa-button--outline'),
        a.target!=='python'&&(site||page||web||window.showDirectoryPicker)?button('Export options',reviewExport,false,'usa-button--unstyled'):null,
        kind!=='source'&&context.value.library?button('Fork as project',()=>dialog.value='fork',false,'usa-button--unstyled'):null,
        kind==='applet'?button('Open copy in browser studio',()=>save('fork'),false,'usa-button--unstyled'):null
      ]),
      ]),
      available&&!site&&!page&&kind!=='source'?h('div',{class:'artifactInput'},[
        kind==='cli'&&!['powershell','sqlite'].includes(id)?field('Arguments as JSON',params):null,
        tutorial?h('div',[
          ...tutorial.map(([label,initial,multi],i)=>h('label',[label,formControl(multi?'textarea':'input',{
            type:multi?undefined:typeof initial==='number'?'number':'text',value:values.value[i],
            onInput:e=>values.value[i]=typeof initial==='number'?e.target.valueAsNumber:e.target.value})])),
          button('Try these values',useFields,busy.value),
          button('Clear example state',()=>{previous=undefined;values.value=tutorial.map(row=>row[1]);input.value=JSON.stringify(sample[0]);output.value=''},busy.value,'usa-button--outline')
        ]):null,
        field(kind==='http'?'Request path':id==='powershell'?'Parameters as JSON':id==='sqlite'?'Seed SQL (defaults to project seed)':kind==='cli'?'Standard input':'Input as JSON',input,kind==='cli'),
        web&&sample?h('div',[
          button('Reset example',()=>{input.value=JSON.stringify(sample[0]);output.value=error.value=''},busy.value,'usa-button--unstyled'),
          h('p',['Expected for example ',h('code',JSON.stringify(sample[1]))])
        ]):null
      ]):null,
      site&&show.value&&!props.gallery?h('section',[
        button(recording.value?'Stop recording':'Record steps',()=>record(!recording.value),replaying.value,'usa-button--outline'),
        recording.value?h('p','Recording clicks and changed fields with IDs. Use public data only. Passwords are skipped and files use sample text.'):null,
        steps.value&&!recording.value?field('Replay steps · JSON',steps,true):null,
        steps.value?h('p','Edit after recording. Add !result=value to assert text, @file=sample for CSV or !download=name.csv to check a download. Copy these steps into Bench Studio to check another version.'):null,
        steps.value?button('Replay on fresh page',replay,recording.value||replaying.value):null
      ]):null,
      !dialog.value?feedback(error.value):null,
      h('div',{ref:mount,class:['previewMount',{intro:web}],style:{width:width.value}}),
      output.value?h('pre',{class:'artifactOutput'},output.value):null,
      message.value?h('p',{role:'status'},message.value):null,
      dialog.value?modal(dialog.value==='fork'?'Fork as project':'Export artifact',()=>dialog.value='',[
        dialog.value==='fork'?h('div',[h('p','Create an independent project from these files. The original and its conversations stay unchanged.'),
          field('New project name',name),button('Create copy',()=>save('fork'),!name.value.trim())]):
          h('div',[h('p','Static review can miss unsafe code and sensitive data. Check all files before sharing. A static site runs outside the preview sandbox.'),
            ...(review.value?.findings||[]).map(f=>feedback(f.path+' · line '+f.line+' · '+f.message,f.blocked?'error':'warning')),
            review.value&&!review.value.findings.length?h('p','No static warnings found.'):null,
            site||page||web?button('Download static site ZIP',()=>save('publish'),!!review.value?.blocked):null,
            button('Download source ZIP',()=>save('zip')),
            site||page||web?button('Download standalone HTML',()=>save('html'),!!review.value?.blocked):null,
            window.showDirectoryPicker?button('Export to folder…',()=>save('folder')):null]),
        feedback(error.value)
      ]):null,
      props.filesView?null:h('div',{class:'explorer'},[
        fileTree(names,file.value,path=>{file.value=path;search.value=''}),
        h('div',{class:'source'},[h('strong',file.value),...sourceView(file.value,a.files[file.value],search)])
      ])
    ]);
  };
}};
