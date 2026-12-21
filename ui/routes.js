'use strict';
// Fragments only. No routing input becomes an API path or a filesystem path.
const routes=(()=>{
  const reports={trends:'Harness trends',frontier:'Model frontier',combined:'Combined frontier',memory:'Hardware fit',gains:'Harness gains',reliability:'Reliability',capabilities:'Capability waterfall',finish:'Solution timing',compare:'Compare runs','cross-tabs':'Cross-tabs',scores:'Challenge scores',recordings:'Recordings',tools:'Tool outcomes',shells:'Shell benchmarks',hunt:'Scavenger hunt',milestones:'Milestones'};
  const settings={models:'Providers',sampling:'Model tuning',harness:'Harness',workflows:'Workflows',commands:'Command tools',guidance:'Guidance',playback:'Playback',privacy:'Privacy'};
  const help={projects:'Projects and sessions',execution:'Agents and sandboxes',benchmarks:'Benchmark-first development',checks:'Checks and DAGs',glossary:'Glossary'};
  const handbook={
    'Install and start':{install:'Install SpudCode',offline:'Air-gapped installation',troubleshooting:'Troubleshooting'},
    'Using SpudCode':{'getting-started':'First steps','help-projects':help.projects,projects:'Projects and checks','browser-projects':'Browser projects',sessions:'Session viewer',tour:'Walkthroughs'},
    'Authoring projects':{'author-projects':'Design a project','help-checks':help.checks},
    'Authoring benchmarks':{'author-benchmarks':'Design a benchmark',benchmarks:'Run a comparison','help-benchmarks':help.benchmarks},
    'Advanced usage':{advanced:'Local experiments','help-execution':help.execution,'fast-feedback':'OpenRouter and jobs','local-https':'Local HTTPS','kiosk-review':'Kiosk investigation'},
    'AI agents':{'agents/overview':'Choose a guide','agents/operator':'Operate SpudCode','agents/runtime':'Work inside a session','agents/skills':'Micro skills'},
    'Contributing':{contributing:'Development guide'},
    Reference:{cli:'Terminal commands','help-glossary':help.glossary}
  };
  const views={artifact:'Artifact',overview:'Overview',map:'Run map',timeline:'Timeline',failures:'Failures',files:'Files',statistics:'Statistics',raw:'Raw events',transcript:'Transcript',benchmark:'Benchmark',code:'Final code',investigation:'Investigation files'};
  const integer=s=>/^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s));
  const project=s=>/^\p{L}[\p{L}\p{N} _-]{0,59}$/u.test(s);
  const key=s=>/^[a-zA-Z0-9_.-]{1,160}$/.test(s)&&!['.','..'].includes(s);
  const encode=encodeURIComponent;
  const identity=s=>s.name&&s.active?encode(s.name)+'/'+s.active:s.tempId?'~/'+encode(s.tempId):'';
  function session(parts){
    const [name,id]=parts;
    if(parts.length!==2)return null;
    if(name==='~')return key(id)?{tempId:id}:null;
    return project(name)&&integer(id)?{name,active:Number(id)}:null;
  }
  function format(path,values={}){
    const q=new URLSearchParams();
    for(const [k,v] of Object.entries(values))if(v!==''&&v!=null)q.set(k,v);
    return '#/'+path+(q.size?'?'+q:'');
  }
  function parse(hash,demo=false){
    const bad={page:'missing',params:{}};
    if(!hash||hash==='#/'||hash==='#')return {page:'home',params:{}};
    if(!hash.startsWith('#/')||hash.length>8192)return bad;
    const [raw,...rest]=hash.slice(2).split('?');
    let parts;
    try{parts=raw.split('/').map(decodeURIComponent)}catch{return bad}
    if(parts.some(x=>!x||/[\\/\x00-\x1f]/.test(x)||x==='.'||x==='..'))return bad;
    const [page,id,sub,...tail]=parts,params=Object.fromEntries(new URLSearchParams(rest.join('?')));
    const result={page,params,path:raw,key:raw};
    switch(page){
      case 'viewer':{
        if(!id)return result;
        const size=['session','candidate'].includes(id)?4:3;
        if(parts.length!==size){
          if(parts.length!==size+2||parts[size]!=='event'||!integer(parts[size+1]))return bad;
          result.event=Number(parts[size+1]);
        }
        if(params.task!==undefined&&!integer(params.task)||params.view!==undefined&&!Object.hasOwn(views,params.view))return bad;
        result.key=raw.split('/').slice(0,size).join('/');
        result.kind=id;
        if(id==='candidate')return !demo&&project(sub)&&key(tail[0])?{...result,project:sub,candidate:tail[0]}:bad;
        if(id==='session'){
          result.target=session(parts.slice(2,4));
          return result.target&&!(demo&&result.target.tempId)?result:bad;
        }
        return ['bench','replay'].includes(id)&&key(sub)?{...result,recording:sub}:bad;
      }
      case 'workspace':
        if(!id)return result;
        result.target=session(parts.slice(1));
        return result.target&&!(demo&&result.target.tempId)?result:bad;
      case 'jobs':return !demo&&!sub&&(!id||key(id))?{...result,job:id}:bad;
      case 'gallery':
        return !demo&&!tail.length&&(!id||key(id))&&(!sub||key(sub))?{...result,app:id,run:sub}:bad;
      case 'studio':return demo||id?bad:{...result,page:'benchStudio'};
      case 'bench':
        if(id==='studio')return demo||sub?bad:{...result,page:'benchStudio'};
        if(id==='new')return demo||sub?bad:{...result,setup:true};
        return !sub&&(!id||key(id))&&(params.compare===undefined||key(params.compare))?{...result,run:id}:bad;
      case 'projects':
        if(!id)return result;
        if(!project(id))return bad;
        if(!sub)return {...result,project:id};
        return sub==='files'?{...result,key:'files/'+id,page:'files',project:id,file:tail.join('/')}:bad;
      case 'analytics':
        if(sub||id&&id!=='bonsai'&&!Object.hasOwn(reports,id))return bad;
        return {...result,report:id==='bonsai'?'recordings':id||'trends'};
      case 'settings':case 'models':{
        const tab=id||'models';
        return sub||page==='models'&&id||!Object.hasOwn(settings,tab)||demo&&!['models','playback','privacy'].includes(tab)?bad:{...result,page:'models',tab};
      }
      case 'help':
        return sub||id&&!Object.hasOwn(help,id)?bad:{...result,topic:id||'projects'};
      case 'home':break;
      case 'files':case 'credits':case 'licenses':break;
      default:return bad;
    }
    return id?bad:result;
  }
  const filePath=(project,file='')=>'projects/'+encode(project)+'/files'+(file?'/'+file.split('/').map(encode).join('/'):'');
  return {reports,settings,help,handbook,views,parse,format,identity,filePath};
})();
if(typeof module!=='undefined')module.exports=routes;
