'use strict';
// This module receives only benchmark summaries. Keep the calculations independent
// of Vue so that the browser and the regression tests exercise the same formulas.
function benchmarkAnalytics(){
  function group(rows,key){
    const result=new Map();
    for(const row of rows){
      const name=key(row);
      if(!result.has(name))result.set(name,[]);
      result.get(name).push(row);
    }
    return result;
  }
  const mean=ns=>ns.length?ns.reduce((a,b)=>a+b,0)/ns.length:null;
  function median(values){
    const ordered=values.filter(Number.isFinite).sort((a,b)=>a-b);
    if(!ordered.length||ordered.length!==values.length)return null;
    const mid=Math.floor(ordered.length/2);
    return ordered.length%2?ordered[mid]:(ordered[mid-1]+ordered[mid])/2;
  }
  function stats(rows){
    if(!rows?.length)return null;
    const points=rows.reduce((s,r)=>s+(r.score??0),0);
    const submitted=rows.filter(r=>Number.isFinite(r.score)).length;
    const perfect=rows.filter(r=>r.score===9).length;
    return {n:rows.length,points,score:points/rows.length,submitted,perfect,
      success:100*perfect/rows.length,submission:100*submitted/rows.length,
      time:median(rows.map(r=>r.elapsedMs)),cost:median(rows.map(r=>r.cost)),
      tools:median(rows.map(r=>r.toolCalls)),granite:median(rows.map(r=>r.graniteMs)),
      deadlines:rows.filter(r=>r.stopReason==='deadline').length,
      errors:rows.filter(r=>r.providerError||r.stopReason==='error').length};
  }
  function stages(rows,separate=false){
    const counts=new Map(),byKey=new Map();
    for(const r of [...rows].sort((a,b)=>a.order-b.order)){
      const published=r.source==='Published'||!!r.study;
      const name=published?r.stage:[r.stage,r.tuning?.profile,r.teaching?'skills':'',r.adaptive===false?'full batches':'',r.seconds?r.seconds+'s':'',r.shell&&r.stage!=='shell'?r.shell:'',r.tuning?(r.tuning.repair?'repair':'strict')+' / '+r.tuning.every+(r.tuning.hints?'':' / no hints'):''].filter(Boolean).join(' · ');
      const rev=published?(r.stage==='Agent'?'S6 / S7':r.revision):r.revision.slice(0,8);
      const day=!published&&Number.isFinite(r.order)?new Date(r.order).toISOString().slice(0,10):'';
      const key=JSON.stringify([r.revision,r.stage,r.adaptive,r.teaching,r.seconds,r.tuning,r.stage==='shell'?null:r.shell,day]);
      const counter=JSON.stringify([key,r.app,r.model]);
      const repeat=(counts.get(counter)||0)+1;
      counts.set(counter,repeat);
      const id=published?r.stage:key+(separate?'#'+repeat:'');
      const suffix=separate&&!published?' #'+repeat:'';
      if(!byKey.has(id))byKey.set(id,{id,name,rev,day,suffix,label:(day?day+' · ':'')+rev+' · '+name+suffix,rows:[],order:r.order});
      byKey.get(id).rows.push(r);
    }
    const result=[...byKey.values()];
    for(const stage of result){
      stage.apps={};
      for(const [app,items] of group(stage.rows,r=>r.app)){
        stage.apps[app]=new Map([...group(items,r=>r.model)].map(([m,rs])=>[m,stats(rs)]));
      }
    }
    return result;
  }
  // Equal weight per model. A repeated run never gives a model extra votes.
  function trend(groups,app,model,matched){
    const visible=groups.filter(g=>g.apps[app]);
    const common=[...(visible[0]?.apps[app].keys()||[])].filter(m=>visible.every(g=>g.apps[app].has(m)));
    return groups.map(g=>{
      const cells=g.apps[app];
      const names=model?[model]:matched?common:[...(cells?.keys()||[])];
      const values=names.map(m=>cells?.get(m)).filter(Boolean);
      return {score:mean(values.map(v=>v.score)),models:values.length,
        attempts:values.reduce((n,v)=>n+v.n,0),perfect:values.reduce((n,v)=>n+v.perfect,0),
        missing:values.reduce((n,v)=>n+v.n-v.submitted,0)};
    });
  }
  function compare(base,next,app){
    const left=base?.apps[app],right=next?.apps[app];
    const rows=[...new Set([...(left?.keys()||[]),...(right?.keys()||[])])].map(model=>{
      const a=left?.get(model),b=right?.get(model);
      return {model,a,b,delta:a&&b?b.score-a.score:null,
        timeDelta:a?.time!=null&&b?.time!=null?b.time-a.time:null};
    });
    const pairs=rows.filter(r=>r.delta!=null);
    return {rows:rows.sort((a,b)=>(b.delta==null?-1:Math.abs(b.delta))-(a.delta==null?-1:Math.abs(a.delta))),pairs:pairs.length,
      gain:mean(pairs.map(r=>r.delta)),wins:pairs.filter(r=>r.delta>0).length,
      losses:pairs.filter(r=>r.delta<0).length,tied:pairs.filter(r=>r.delta===0).length};
  }
  function frontier(stage,app){
    const rows=[...(stage?.apps[app]||[])].map(([model,v])=>({model,...v}));
    const eligible=rows.filter(v=>v.submitted&&v.time!=null&&v.time>0);
    for(const r of rows)r.front=eligible.includes(r)&&!eligible.some(o=>
      o.score>=r.score&&o.time<=r.time&&(o.time<r.time||o.score>r.score));
    return rows.sort((a,b)=>Number(b.front)-Number(a.front)||b.score-a.score||a.time-b.time);
  }
  // Nominal total parameter counts in billions. The first size in 35B-A3B
  // denotes the whole model. An active expert count is not a memory estimate.
  const sizes=new Map([
    ['thinkingmachines/inkling-2-mini',[26.4,'https://thinkingmachines.ai/model-card/inkling-2-mini/']],
    ['upstage/solar-mini-4-5',[34,'https://console.upstage.ai/docs/models/solar-mini-4-5']],
    ['nvidia/nemotron-3.5-lightning',[30,'https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4']],
    ['z-ai/glm-4.7-flash',[30,'https://huggingface.co/zai-org/GLM-4.7-Flash']],
    ['mistralai/mistral-nemo',[12,'https://docs.mistral.ai/models/mistral-nemo-12b-24-07']],
    ['cohere/command-r7b-12-2024',[7,'https://huggingface.co/docs/transformers/model_doc/cohere2']]
  ]);
  function modelSize(model){
    if(sizes.has(model))return sizes.get(model)[0];
    const size=/(?:^|[-_/:])(\d+(?:\.\d+)?)b(?=$|[-_:./])/i.exec(model);
    return size?Number(size[1]):null;
  }
  const family=r=>r.app.startsWith('hunt-')?'Hunts':r.app.startsWith('shell-')?'Shells':'Apps';
  function repeatGroups(rows){
    // A change to the task, scorer or harness is a different experiment.
    const key=r=>JSON.stringify([r.model,r.app,r.rubric,r.source,r.provider,r.revision,r.stage,r.tuning,
      r.shell,r.adaptive,r.teaching,r.seconds]);
    const results=[];
    for(const attempts of group(rows,key).values()){
      if(attempts.length<2)continue;
      const scores=attempts.map(r=>r.score??0).sort((a,b)=>a-b);
      const percentile=p=>{
        const i=(scores.length-1)*p,lo=Math.floor(i);
        return scores[lo]+(scores[Math.ceil(i)]-scores[lo])*(i-lo);
      };
      results.push({attempts,low:scores[0],q1:percentile(.25),mid:percentile(.5),q3:percentile(.75),
        high:scores.at(-1),...stats(attempts)});
    }
    return results.sort((a,b)=>b.n-a.n||b.high-b.low-(a.high-a.low));
  }
  function improvements(rows,app,baseline){
    // Split rubrics before averaging so changes to grading never look like gains.
    const pool=rows.filter(r=>r.app===app);
    const key=r=>JSON.stringify([r.provider,r.rubric,r.source]);
    const series=[];
    for(const runs of group(pool,key).values()){
      const builds=stages(runs);
      const reference=builds.find(g=>g.id===baseline);
      const models=group(runs,r=>r.model);
      const columns=builds.map((g,i)=>{
        const prior=reference||builds[i-1];
        const cells=new Map();
        if(prior&&prior!==g)for(const [m,now] of g.apps[app]){
          const before=prior.apps[app].get(m);
          if(before)cells.set(m,{before,now,delta:now.score-before.score});
        }
        return {g,prior,cells};
      });
      series.push({builds,columns,models:[...models.keys()].sort(),rubric:runs[0].rubric,provider:runs[0].provider,source:runs[0].source});
    }
    return series;
  }
  function memoryEstimate(model,bits,reserve){
    const size=modelSize(model);
    if(size==null)return {size:null,weights:null,total:null};
    const weights=size*1e9*bits/8/2**30;
    return {size,weights,total:weights+reserve};
  }
  function suiteBatches(rows){
    // The CLI writes different stages, budgets and forced shells for each
    // family. Only join a full suite within the same build and UTC run day.
    const batches=[];
    const key=r=>JSON.stringify([r.source,r.provider,r.revision,r.tuning,r.adaptive,r.teaching,
      r.source==='My runs'&&Number.isFinite(r.order)?new Date(r.order).toISOString().slice(0,10):'']);
    for(const [build,rs] of group(rows,key)){
      const parts={Apps:[],Shells:[],Hunts:[]};
      const variant=r=>JSON.stringify([family(r),r.stage,r.seconds,family(r)==='Apps'?r.shell:r.rubric]);
      const add=(name,items,id,detail)=>{
        const tasks=[...new Set(items.map(r=>r.app))];
        if(tasks.length<2)return;
        const r=items[0],day=JSON.parse(build).at(-1);
        const label=[name+' · '+tasks.length+' tasks',day,String(r.revision).slice(0,8),detail,r.tuning?.profile,
          r.teaching?'skills':'',r.adaptive===false?'full batches':'',r.tuning?(r.tuning.repair?'repair':'strict')+' / '+r.tuning.every+(r.tuning.hints?'':' / no hints'):''].filter(Boolean).join(' · ');
        batches.push({id:JSON.stringify([build,id]),label,tasks,items,latest:Math.max(...items.map(x=>x.order))});
      };
      for(const [id,items] of group(rs,variant)){
        const r=items[0],name=family(r);
        const detail=[r.stage,r.seconds&&r.seconds+'s',name==='Apps'?r.shell:r.rubric].filter(Boolean).join(' · ');
        // Different versions of a task must never share a model's average.
        if([...group(items,x=>x.app).values()].some(task=>new Set(task.map(x=>x.rubric)).size>1))continue;
        add(name,items,id,detail);
        if(new Set(items.map(x=>x.app)).size===(name==='Hunts'?6:4))parts[name].push({items,id,detail});
      }
      for(const a of parts.Apps)for(const s of parts.Shells)for(const h of parts.Hunts){
        const items=[...a.items,...s.items,...h.items];
        if(![...group(items,r=>r.model).values()].some(rs=>new Set(rs.map(r=>r.app)).size===14))continue;
        add('Full suite',items,[a.id,s.id,h.id],[a,s,h].map(p=>p.detail).join(' / '));
      }
    }
    return batches.sort((a,b)=>Number(b.tasks.length===14)-Number(a.tasks.length===14)||b.latest-a.latest);
  }
  function suiteFrontier(batch,resource='time',minimum=50){
    const max=batch.tasks.length*9,items=[];
    for(const [model,attempts] of group(batch.items,r=>r.model)){
      const cells=group(attempts,r=>r.app);
      const complete=cells.size===batch.tasks.length;
      const sum=fn=>{
        const values=[...cells.values()].map(fn);
        return complete&&values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;
      };
      const score=sum(rs=>mean(rs.map(r=>r.score??0)));
      const time=sum(rs=>median(rs.map(r=>r.elapsedMs)));
      const cost=sum(rs=>rs.every(r=>Number.isFinite(r.cost))?mean(rs.map(r=>r.cost)):null);
      const size=modelSize(model);
      const x=resource==='size'?size:resource==='cost'?cost:time;
      const submitted=attempts.some(r=>Number.isFinite(r.score));
      const reason=!complete?'Incomplete':x==null?'Unknown '+resource:!submitted?'No submission':score*100<max*minimum?'Below floor':'';
      items.push({model,score,time,cost,size,sizeSource:sizes.get(model)?.[1],x,reason,cells,n:attempts.length,
        perfect:[...cells.values()].filter(rs=>rs.every(r=>r.score===9)).length});
    }
    const eligible=items.filter(r=>!r.reason);
    for(const r of items)r.front=!r.reason&&!eligible.some(other=>other.x<=r.x&&other.score>=r.score&&
      (other.x<r.x||other.score>r.score));
    items.sort((a,b)=>(b.score??-1)-(a.score??-1)||(a.x??Infinity)-(b.x??Infinity));
    return {items,max,edge:items.filter(r=>r.front).sort((a,b)=>a.x-b.x)};
  }
  function challengeScores(groups,stage,ids,history){
    if(!stage)return [];
    const earlier=groups.filter(g=>g.order<stage.order&&(!history||g.id===history));
    const rows=[];
    for(const [model,attempts] of group(stage.rows.filter(r=>ids.includes(r.app)),r=>r.model)){
      const cells=ids.map(id=>stage.apps[id]?.get(model));
      const total=cells.every(Boolean)?cells.reduce((sum,c)=>sum+c.score,0):null;
      const prior=earlier.flatMap(g=>g.rows.filter(r=>r.model===model));
      rows.push({model,cells,total,previous:['dating','kiosk'].map(app=>stats(prior.filter(r=>r.app===app))),...stats(attempts)});
    }
    return rows.sort((a,b)=>(b.total??-1)-(a.total??-1)||a.time-b.time);
  }
  // A published batch can also be present in the author's local archive.
  function combinedRows(rows){
    const fingerprint=(r,hash)=>JSON.stringify([hash,r.app,r.model,r.elapsedMs,r.score,r.toolCalls]);
    const known=new Set(rows.filter(r=>r.source==='Published'&&r.build).map(r=>fingerprint(r,r.build)));
    return rows.filter(r=>!r.study&&r.provider==='openrouter'&&(r.source==='Published'||!known.has(fingerprint(r,r.revision))));
  }
  function huntBatches(rows){
    const key=r=>JSON.stringify([r.provider,r.revision,r.rubric,r.tuning,r.seconds,r.adaptive]);
    return [...group(rows,key)].map(([id,items])=>{
      const r=items[0],build=String(r.revision).slice(0,8);
      const label=[r.rubric?.endsWith('-b')?'Layout B':'Layout A',r.provider,r.studyTag||build,r.tuning?.profile,
        r.seconds?r.seconds+'s':'',items.length+' attempts'].filter(Boolean).join(' · ');
      return {id,label,rubric:r.rubric,items,latest:Math.max(...items.map(row=>row.order??0))};
    }).sort((a,b)=>b.latest-a.latest);
  }
  // Multiple attempts with identical settings count as one model/menu pair.
  function huntPairs(base,next){
    if(!base||!next||base.rubric!==next.rubric)return [];
    const byPair=rs=>group(rs,r=>JSON.stringify([r.model,r.app]));
    const earlier=byPair(base.items),out=[];
    for(const [key,items] of byPair(next.items)){
      const prior=earlier.get(key);
      if(!prior)continue;
      const a=stats(prior),b=stats(items);
      out.push({model:items[0].model,app:items[0].app,before:a.score,after:b.score,change:b.score-a.score});
    }
    return out;
  }
  function csv(rows){
    const quote=v=>{
      let s=String(v??'');
      if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;
      return '"'+s.replaceAll('"','""')+'"';
    };
    const fields=['source','provider','app','rubric','fileHits','failed','repeats','readRepeats','outputBytes','firstPathMs','inputTokens','outputTokens','profile','sampling','toolMode','hinting','checkEvery','model','revision','stage','order','score','elapsedMs','wallMs','shell','graniteMs','toolCalls','cost','stopReason','seconds','adaptive','teaching'];
    return [fields.join(','),...rows.map(r=>{const values={...r,...r.hunt,profile:r.tuning?.profile,sampling:r.tuning?.sampling?JSON.stringify(r.tuning.sampling):undefined,toolMode:r.tuning?(r.tuning.repair?'repair':'strict'):undefined,hinting:r.tuning?.hints,checkEvery:r.tuning?.every};return fields.map(k=>quote(values[k])).join(',')})].join('\r\n');
  }
  return {repeatGroups,improvements,memoryEstimate,suiteFrontier,suiteBatches,modelSize,huntBatches,huntPairs,stats,stages,trend,compare,frontier,csv,combinedRows,challengeScores};
}
if(typeof module!=='undefined')module.exports=benchmarkAnalytics();

if(typeof window!=='undefined')pages.analytics={setup(){
  const calc=benchmarkAnalytics();
  const studyLink=destination.value.path==='analytics/bonsai';
  const localReports=['combined','memory','reliability','capabilities','finish'];
  const localSuite=!demoSite&&localReports.includes(destination.value.report);
  const rows=ref([]),excluded=ref(0),error=ref(''),loading=ref(true),source=ref(studyLink?'Bonsai study':localSuite?'My runs · openrouter':'Published');
  const modes=Object.values(routes.reports).filter(name=>name!=='Scavenger hunt'||!demoSite||window.datasetSpud?.hunt);
  const view=ref(routes.reports[destination.value.report]),app=ref('kiosk'),model=ref(''),metric=ref('score'),matched=ref(true),separate=ref(false);
  const left=ref('Neutral'),right=ref('Skills'),layout=ref('stages'),selected=ref('Skills'),focus=ref(''),order=ref('');
  const labels=challengeTitles,boardId=ref(''),historyId=ref('');
  const names={score:'Mean checks / 9',time:'Median seconds',success:'Perfect runs %',submission:'Submission %',tools:'Median tool calls',
    cost:'Median reported USD',granite:'Estimated Granite seconds',n:'Attempts',errors:'Errors',deadlines:'Deadlines'};
  const fmt=(n,d=1)=>n==null?'—':Number(n.toFixed(d)).toString();
  const seconds=n=>n==null?'—':fmt(n/1000)+'s';
  const value=(n,key)=>n==null?'—':key==='time'||key==='granite'?seconds(n):key==='cost'?'$'+n.toFixed(5):
    ['success','submission'].includes(key)?fmt(n)+'%':fmt(n,2);
  const combined='Published + my OpenRouter runs';
  const count=(n,label)=>n+' '+label+(n===1?'':'s');
  const sourceKey=r=>r.source==='Published'||r.study?r.source:r.source+' · '+r.provider;
  const modelName=m=>m.split(/[\\/]/).at(-1);
  const modelCell=m=>h('span',{class:'modelName',title:m,'data-sort':modelName(m)},[modelName(m),h('small',m.slice(0,-modelName(m).length).replace(/[\\/]$/,''))]);
  const btn=(text,click,opts={})=>h('button',{type:'button',onClick:click,...opts},text);
  const select=(label,current,choices,change)=>h('label',[label,h('select',{'aria-label':label,class:'usa-select',value:current,onChange:e=>change(e.target.value)},
    choices.map(([id,name])=>h('option',{value:id},name)))]);
  const choose=(label,field,choices)=>select(label,field.value,choices,x=>field.value=x);
  const toggle=(text,field)=>h('label',{class:'analyticsCheck'},[h('input',{type:'checkbox',checked:field.value,onChange:e=>field.value=e.target.checked}),text]);
  const tools=(...items)=>h('div',{class:'analyticsFilters'},items);
  const note=text=>h('p',{class:'reportNote'},text);
  const empty=text=>h('p',{class:'noResults'},text);
  const includes=(r,s)=>s===combined?r.provider==='openrouter':sourceKey(r)===s;
  const appChooser=()=>choose('Challenge',app,Object.entries(labels).filter(([id])=>rows.value.some(r=>includes(r,source.value)&&r.app===id)));
  const pair=g=>[g.id,g.label];
  const list=(groups,field,distance=1)=>{
    const available=groups.filter(g=>g.apps[app.value]);
    return available.find(g=>g.id===field.value)||available.at(-distance)||available[0];
  };
  const table=reportTable;
  const summary=items=>h('dl',{class:'reportNumbers'},items.map(([k,v])=>h('div',[h('dt',k),h('dd',[v])])));
  function delta(n,time=false){
    if(n==null)return '—';
    const direction=Math.sign(n)*(time?-1:1);
    return h('strong',{class:direction>0?'gain':direction<0?'loss':'same'},
      (n>0?'+':n<0?'−':'')+(time?seconds(Math.abs(n)):fmt(Math.abs(n),2)));
  }
  async function refresh(){
    loading.value=true;error.value='';
    try{
      const data=await api('analytics');
      rows.value=data.rows;excluded.value=data.excluded||0;
      if(!rows.value.some(r=>source.value===combined?sourceKey(r)==='My runs · openrouter':sourceKey(r)===source.value))source.value='Published';
    }catch(e){error.value=e.message}finally{loading.value=false}
  }
  onMounted(refresh);
  function download(data){
    const a=document.createElement('a');
    a.download='spudcode-benchmarks.csv';
    a.href=URL.createObjectURL(new Blob([calc.csv(data)],{type:'text/csv;charset=utf-8'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function chart(title,width,children,max=9,low=0){
    const intervals=(max-low)%6===0?6:9;
    return h('div',{class:['reportPlot',width>800?'widePlot':'',width<600?'smallPlot':'']},[h('svg',{viewBox:'0 0 '+width+' 326',width,height:326,role:'group','aria-label':title},[
      h('title',title),
      ...Array.from({length:intervals+1},(_,i)=>i*9/intervals).flatMap(n=>[
        h('line',{class:'gridLine',x1:42,x2:width-30,y1:260-n*25,y2:260-n*25}),
        h('text',{x:27,y:265-n*25,'text-anchor':'end'},String(low+n*(max-low)/9))
      ]),
      h('text',{x:8,y:15,class:'chartUnit'},'Checks passed'),...children
    ])]);
  }
  function trends(groups,models){
    const data=Object.keys(labels).filter(id=>groups.some(g=>g.apps[id])).map(appId=>({appId,points:calc.trend(groups,appId,model.value,matched.value)}));
    const width=Math.max(660,groups.length*(groups.some(g=>g.day)?140:108)+40);
    const x=i=>groups.length===1?width/2:76+i*(width-150)/(groups.length-1);
    const lines=groups.flatMap((g,i)=>[
      h('text',{x:x(i),y:287,'text-anchor':'middle',class:'chartUnit'},g.name.split(' · ')[0]+g.suffix),
      h('text',{x:x(i),y:307,'text-anchor':'middle'},g.day?g.day.slice(5)+' '+g.rev:g.rev)
    ]);
    for(const {appId,points} of data){
      points.forEach((p,i)=>{
        if(p.score==null)return;
        const y=260-p.score*25;
        if(points[i-1]?.score!=null)lines.push(h('line',{class:'series '+appId,x1:x(i-1),x2:x(i),y1:260-points[i-1].score*25,y2:y}));
        const label=labels[appId]+' · '+groups[i].label+' · '+fmt(p.score,2)+'/9 · '+p.models+' models';
        const attrs={class:'marker '+appId};
        const cx=x(i);
        if(appId==='password'||appId==='reader'){
          const d=appId==='reader'?'M '+(cx+10)+' '+(y-7)+' l 7 13 h -14 Z':'M '+(cx-10)+' '+(y-8)+' l 8 8 -8 8 -8 -8 Z';
          lines.push(h('g',[h('title',label),h('path',{...attrs,d})]));
          return;
        }
        lines.push(h('g',[h('title',label),appId==='kiosk'?h('circle',{...attrs,cx:x(i),cy:y,r:7}):
          h('rect',{...attrs,x:x(i)-5,y:y-5,width:10,height:10})]));
      });
    }
    const shown=data.some(d=>d.points.some(p=>p.score!=null));
    const changes=data.map(({points,appId})=>{
      const valid=points.filter(p=>p.score!=null);
      const high=Math.max(...valid.map(p=>p.score));
      const peak=groups[points.findIndex(p=>p.score===high)];
      return h('div',[
        h('b',{class:'legend '+appId},labels[appId]),
        !peak?note('No comparable observations'):h('div',[
          h('strong',{class:'peak'},fmt(high,2)+' / 9'),
          h('span',(valid.length===1?'One condition · ':'Best mean · ')+peak.label),
          valid.length>1?h('p',['First to last ',delta(valid.at(-1).score-valid[0].score),' checks']):null
        ])
      ]);
    });
    return [
      tools(choose('Model',model,[['','All models'],...models.map(m=>[m,m])]),!model.value?toggle('Same models at every stage',matched):null),
      h('h2','Checks passed across harness versions'),
      h('div',{class:['trendLayout',data.length>2?'multiTrend':'']},[
        shown?chart('Mean checks by harness stage',width,lines):empty('No common models. Clear the matching filter to see all available runs.'),
        h('div',{class:'trendKey'},changes)
      ]),
      note('Each point averages the selected models equally within one challenge. '+(source.value==='Bonsai study'?'S43 is the baseline. S47 adds automatic repair, periodic checks and hints. ':source.value==='Published'?'Agent uses S6 for Second Date and S7 for Kiosk. Both S22 starters used the same harness. ':'Stages group runs by build, UTC day and configuration, ordered by first attempt. ')+
        'Changes in strategy, routing and sampling can all affect the result.'),
      table('Stage results',['Harness',...data.flatMap(d=>[labels[d.appId]+' / 9','Change']),'Attempts','Perfect','No submission'],
        groups.map((g,i)=>{
          const cells=data.map(d=>d.points[i]);
          return [g.label,...cells.flatMap((p,j)=>{
            const prev=data[j].points.slice(0,i).findLast(q=>q.score!=null);
            return [fmt(p.score,2),delta(p.score!=null&&prev?.score!=null?p.score-prev.score:null)];
          }),...['attempts','perfect','missing'].map(k=>String(cells.reduce((sum,c)=>sum+c[k],0)))];
        }))
    ];
  }
  function scatter(marks,items,plotted,active,x,y,describe,width=680){
    // Keep the true data coordinates. Offset only overlapping number labels.
    const positions=new Map();
    for(const r of plotted){
      const px=x(r),py=y(r);
      let point;
      for(let ring=0;ring<12&&!point;ring++){
        const count=ring?ring*6:1;
        for(let i=0;i<count;i++){
          const a=2*Math.PI*i/count,cx=px+ring*28*Math.cos(a),cy=py+ring*28*Math.sin(a);
          if(cx<40||cx>width-25||cy<21||cy>262||[...positions.values()].some(p=>Math.hypot(p.cx-cx,p.cy-cy)<27))continue;
          point={cx,cy};break;
        }
      }
      positions.set(r,point||{cx:px,cy:py});
      if(point&&(point.cx!==px||point.cy!==py))marks.push(h('line',{class:'leader',x1:px,y1:py,x2:point.cx,y2:point.cy}),h('circle',{cx:px,cy:py,r:3}));
    }
    const picks=plotted.slice().sort((a,b)=>Number(a===active)-Number(b===active));
    for(const r of picks){
      const {cx,cy}=positions.get(r);
      const label=r.model+' · '+describe(r);
      const pick=()=>focus.value=r.model;
      marks.push(h('g',{class:['scatter',r.front?'onEdge':'',r===active?'picked':''],role:'button',tabindex:0,'aria-label':label,
        onClick:pick,onKeydown:e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();pick()}}},[
        h('title',label),h('circle',{cx,cy,r:r===active?13:10}),
        h('text',{x:cx,y:cy+4,'text-anchor':'middle'},String(items.indexOf(r)+1))
      ]));
    }
  }
  const precision=ref('4'),allowance=ref('2'),capacity=ref('8'),baseRun=ref(''),repeatTask=ref('');
  const metricCell=(value,text)=>h('span',{'data-sort':value},text);
  const recording=(r,label)=>{
    const id=r.recording||(r.source!=='My runs'?r.id:null);
    return id?link('viewer/'+(r.recording&&!demoSite?'bench/':'replay/')+encodeURIComponent(id),label):label;
  };
  function hardware(models){
    const option=(options,field,initial)=>options.includes(Number(field.value))?Number(field.value):initial;
    const budgets=[4,6,8,12,16,24,32,48,64,96,128],reserves=[0,1,2,3,4,6,8,12,16],widths=[1.58,2,3,4,4.5,5,6,8,16];
    const bits=option(widths,precision,4),reserve=option(reserves,allowance,2),budget=option(budgets,capacity,8);
    const data=models.map(model=>({model,...calc.memoryEstimate(model,bits,reserve)}))
      .sort((a,b)=>(a.total??Infinity)-(b.total??Infinity));
    const known=data.filter(r=>r.size!=null),fits=known.filter(r=>r.total<=budget).length;
    const binary=v=>v==null?'Unknown':v.toFixed(2)+' GiB';
    const options=values=>values.map(n=>[String(n),n+' GiB']);
    const lines=[...new Set([4,8,16,budget])];
    const max=Math.ceil(Math.max(...lines,...known.map(r=>r.total))*1.03);
    const pct=n=>100*n/max+'%';
    const scale=r=>h('div',{class:'memoryTrack','data-sort':r.total,title:binary(r.total)+' estimated'},[
      h('span',{class:'weightsBar',style:{width:pct(r.weights)}}),
      h('span',{class:'reserveBar',style:{width:pct(reserve)}}),
      ...lines.map(n=>h('i',{class:n===budget?'budgetLine':'',style:{left:pct(n)},title:n+' GiB'}))
    ]);
    return [
      tools(choose('Memory budget',capacity,options(budgets)),choose('Bits per weight',precision,widths.map(n=>[String(n),n+' bits'])),
        choose('Runtime allowance',allowance,options(reserves))),
      h('h2',fits+' of '+known.length+' known sizes within '+budget+' GiB'),
      note('Estimate for one model at a time. Set the budget to usable GPU memory or the portion of unified memory you can spare. '+(data.length-known.length)+' models have unknown sizes.'),
      h('p',{class:'timeKey'},[h('span','Weights'),h('span','Runtime allowance'),' · Lines at 4, 8 and 16 GiB. The red line marks your budget.']),
      table('Memory estimates · '+bits+' bits per weight',['Model','Parameters','Weights','Scale 0–'+max+' GiB','Estimate','Room left'],
        data.map(r=>[modelCell(r.model),metricCell(r.size,r.size==null?'Unknown':r.size+'B'),
          metricCell(r.weights,binary(r.weights)),r.size==null?'—':scale(r),metricCell(r.total,binary(r.total)),
          r.total==null?'—':h('strong',{class:r.total<=budget?'gain':'loss','data-sort':budget-r.total},
            binary(Math.abs(budget-r.total))+(r.total<=budget?' free':' over'))])),
      note('Weights = total parameters × bits per weight ÷ 8. One GiB is 2³⁰ bytes. The allowance is your estimate for context, working memory and file overhead. Sizes are nominal. Specific quantizations and local downloads may be unavailable. Measure on the target machine before planning a deployment.')
    ];
  }
  function reliability(data){
    const groups=calc.repeatGroups(data);
    const tasks=[...new Set(groups.map(g=>g.attempts[0].app))];
    const visible=groups.filter(g=>!tasks.includes(repeatTask.value)||g.attempts[0].app===repeatTask.value);
    const box=g=>{
      const pos=n=>100*n/9+'%';
      const description='Min '+g.low+', lower quartile '+fmt(g.q1,2)+', median '+g.mid+', upper quartile '+fmt(g.q3,2)+', max '+g.high;
      return h('div',{class:'scoreBox',role:'img','aria-label':description,title:description,'data-sort':g.mid},[
        h('span',{class:'whisker',style:{left:pos(g.low),width:pos(g.high-g.low)}}),
        h('span',{class:'quartiles',style:{left:pos(g.q1),width:pos(g.q3-g.q1)}}),
        h('span',{class:'middle',style:{left:pos(g.mid)}}),
        ...[...new Set(g.attempts.map(r=>r.score??0))].map(n=>h('i',{style:{left:pos(n)}}))
      ]);
    };
    return [h('h2','Does the model get the same result twice?'),
      note('Each row holds the model, task, grader version, provider, harness build, strategy, time limit and recorded settings constant. Single attempts are excluded.'),
      groups.length?tools(choose('Repeated task',repeatTask,[['','All'],...tasks.map(k=>[k,labels[k]])])):null,
      !groups.length?empty('No matching repeats in this source. Run the same benchmark twice under the same settings to compare scores.'):
        table('Repeated scores · '+visible.length+' groups',['Model','Challenge','Build','Runs','Range 0–9','Median','9/9','Individual scores'],
          visible.map(g=>{
            const r=g.attempts[0];
            return [modelCell(r.model),labels[r.app],h('span',{title:[r.provider,r.rubric,r.seconds,r.shell,r.tuning?.profile].filter(Boolean).join(' · ')},r.revision.slice(0,8)+' · '+r.stage),
              g.n,box(g),g.mid,g.perfect+' / '+g.n,h('div',{class:'runLinks'},g.attempts.map((r,i)=>h('span',{title:'Attempt '+(i+1)},recording(r,r.score==null?'NS':String(r.score)))))];
          })),
      note('The line spans the minimum to maximum. The box covers the middle half of scores, with a red median and dots at observed scores. NS means no submission and counts as zero. Small samples give rough estimates. Select a linked score to open the recording.')];
  }
  function gains(data){
    const choices=Object.keys(labels).filter(id=>data.some(r=>r.app===id));
    const task=choices.includes(app.value)?app.value:choices[0];
    const candidates=calc.improvements(data,task,baseRun.value);
    const pairings=candidates.filter(s=>s.builds.length>1);
    const cell=pair=>{
      if(!pair)return '—';
      const n=pair.delta;
      const level=Math.min(3,Math.ceil(Math.abs(n)/3));
      return h('span',{class:'heat changeHeat '+(n<0?'down':n>0?'up':'level')+level,'data-sort':n,
        title:fmt(pair.before.score,2)+' → '+fmt(pair.now.score,2)+' points · '+pair.before.n+' and '+pair.now.n+' attempts'},
        (n>0?'+':'')+fmt(n,2));
    };
    return [
      tools(select('Challenge',task,choices.map(k=>[k,labels[k]]),x=>{app.value=x;baseRun.value=''}),
        select('Compare against',baseRun.value,[['','Previous condition'],...pairings.flatMap(s=>s.builds.map(pair))],x=>baseRun.value=x)),
      h('h2','Which models gained or lost points?'),
      note('Each colored cell is a change in mean checks out of nine. Green means a gain, red a loss. Hover for both scores. A dash means no matching pair. Settings, sampling and provider changes can also affect results.'),
      ...pairings.flatMap(s=>{
        if(baseRun.value&&!s.builds.some(g=>g.id===baseRun.value))return [];
        const relevant=s.columns.filter(c=>c.prior&&c.prior!==c.g);
        const matched=s.models.filter(m=>relevant.some(c=>c.cells.has(m)));
        if(!matched.length)return [];
        return [table([labels[task],s.provider,s.rubric,s.source].join(' · '),['Model',...relevant.map(c=>c.g.label)],
          matched.map(m=>[modelCell(m),...relevant.map(c=>cell(c.cells.get(m)))])),
          note('Each column compares with '+(baseRun.value?s.builds.find(g=>g.id===baseRun.value).label:'the preceding recorded condition, beginning with '+s.builds[0].label)+'. Only identical challenge and grader versions are paired.')];
      }),
      !pairings.some(s=>(!baseRun.value||s.builds.some(g=>g.id===baseRun.value))&&s.columns.some(c=>c.cells.size))?
        empty('No matching model pairs. Try a different challenge, reference or data source.'):null
    ];
  }
  function evidenceCharts(data,timing){
    const attempts=data.filter(r=>['password','reader','kiosk','dating'].includes(r.app));
    const choices=calc.suiteBatches(attempts);
    const selected=choices.find(x=>x.id===suiteId.value)||choices[0];
    const all=suiteId.value==='all'||!selected;
    return h(CapabilityCharts,{key:JSON.stringify([timing,source.value,all?'all':selected.id]),attempts:all?attempts:selected.items,timing},
      ()=>select('Application cohort',all?'all':selected.id,[...choices.map(pair),['all','All application attempts']],id=>suiteId.value=id));
  }
  const suiteId=ref(''),axis=ref('time'),floor=ref('50'),zoom=ref(false);
  const narrow=window.matchMedia('(max-width: 40rem)'),compactPlot=ref(narrow.matches);
  const resizePlot=()=>compactPlot.value=narrow.matches;
  onMounted(()=>narrow.addEventListener('change',resizePlot));
  onUnmounted(()=>narrow.removeEventListener('change',resizePlot));
  function combinedFrontier(data){
    const batches=calc.suiteBatches(data);
    const batch=batches.find(b=>b.id===suiteId.value)||batches[0];
    if(!batch)return empty('This data source needs at least two challenges from one harness build. Choose another source above.');
    const axes={time:'Agent time',cost:'Reported cost',size:'Model size'};
    const resource=Object.hasOwn(axes,axis.value)?axis.value:'time';
    const minimum=['0','50','75','90'].includes(floor.value)?Number(floor.value):50;
    const {items,max,edge}=calc.suiteFrontier(batch,resource,minimum);
    const low=zoom.value?max-9:0;
    const plotted=items.filter(r=>r.score!=null&&r.score>=low&&r.x!=null);
    const active=items.find(r=>r.model===focus.value)||edge.at(-1)||plotted[0]||items[0];
    const number=r=>items.indexOf(r)+1;
    const points=r=>r.score==null?'—':fmt(r.score,2)+' / '+max;
    const dollars=n=>n==null?'Unknown':'$'+n.toFixed(5);
    const size=n=>n==null?'Unknown':n+'B';
    const format=n=>resource==='cost'?dollars(n):resource==='size'?size(n):duration(n);
    const status=r=>r.reason||(r.front?'Yes':'No');
    const filters=tools(
      select('Challenge set and build',batch.id,batches.map(pair),id=>{suiteId.value=id;focus.value=''}),
      select('Resource',resource,Object.entries(axes),s=>axis.value=s),
      select('Frontier minimum',String(minimum),['0','50','75','90'].map(v=>[v,v==='0'?'All scores':v+'% of checks']),s=>floor.value=s));
    const plot=()=>{
      if(!plotted.length)return empty('No complete results with known '+axes[resource].toLowerCase()+' in this score range.');
      const values=plotted.map(r=>r.x);
      const lo=Math.min(...values),hi=Math.max(...values);
      // Spread out the fast models when the slowest runs dominate the scale.
      const log=lo>0&&hi/lo>=5;
      const start=log?Math.log(lo):0,end=log?Math.log(hi):hi||1;
      const width=compactPlot.value?360:680,ticks=compactPlot.value?3:5;
      const x=n=>58+(width-114)*((log?Math.log(n):n)-start)/(end-start);
      const y=r=>260-225*(r.score-low)/(max-low);
      const marks=[];
      for(let i=0;i<=ticks;i++){
        const tick=start+(end-start)*i/ticks;
        const n=log?Math.exp(tick):tick;
        const label=resource==='time'?fmt(n/60000,2)+'m':resource==='cost'?'$'+fmt(n,4):fmt(n,1)+'B';
        marks.push(h('text',{x:x(n),y:285,'text-anchor':'middle'},label));
      }
      marks.push(h('text',{x:width/2,y:315,'text-anchor':'middle',class:'chartUnit'},
        axes[resource]+(resource==='time'?' in minutes':resource==='cost'?' in USD':' in billions of parameters')+(log?' · log scale':'')));
      const threshold=minimum*max/100;
      if(threshold>low)marks.push(h('line',{class:'scoreFloor',x1:42,x2:width-30,y1:y({score:threshold}),y2:y({score:threshold})}));
      marks.push(h('polyline',{class:'frontLine',points:edge.filter(r=>r.score>=low).map(r=>x(r.x)+','+y(r)).join(' ')}));
      scatter(marks,items,plotted,active,r=>x(r.x),y,r=>points(r)+' · '+format(r.x),width);
      return chart('Combined scores by '+axes[resource]+'. Choose a model below to inspect its scores.',width,marks,max,low);
    };
    const pick=r=>btn(number(r)+' · '+modelName(r.model),()=>focus.value=r.model,
      {title:r.model,class:'reportLink','aria-pressed':r===active,'data-sort':modelName(r.model)});
    const sortable=(key,text)=>h('span',{'data-sort':key},text);
    const taskRows=batch.tasks.map(app=>{
      const rs=active.cells.get(app)||[];
      const stats=calc.stats(rs);
      const links=rs.filter(r=>r.recording||r.id&&r.source==='Published').map((r,i)=>
        link('viewer/'+(r.recording&&!demoSite?'bench/':'replay/')+encodeURIComponent(r.recording||r.id),
          rs.length>1?'Run '+(i+1):'View run'));
      return [labels[app]||app,stats?fmt(stats.score,2)+' / 9':'—',rs.length,seconds(stats?.time),
        dollars(rs.length&&rs.every(r=>Number.isFinite(r.cost))?rs.reduce((a,r)=>a+r.cost,0)/rs.length:null),
        rs.length?[...new Set(rs.map(r=>r.stopReason))].join(', '):'—',links.length?h('div',{class:'runLinks'},links):'—'];
    });
    return [filters,h('div',{class:'reportHead'},[h('h2','Combined frontier · '+max+' checks'),toggle('Zoom to '+(max-9)+'–'+max+' points',zoom)]),
      note('Higher scores and lower resource use are better. Each of the '+batch.tasks.length+' challenges contributes up to nine points. '+(minimum*max/100>low?'The dashed line marks the minimum score for the frontier. ':'')+'Select a point or model for the breakdown.'),
      h('div',{class:'trendLayout'},[plot(),h('div',{class:'trendKey suiteKey'},[
        h('div',[h('b',{class:'legend'},edge.length+' on the frontier'),
          ...edge.map(r=>h('div',[pick(r),h('small',points(r)+' · '+format(r.x))]))]),
        h('div',[h('b',number(active)+' · '+modelName(active.model)),h('strong',{class:'peak'},points(active)),
          h('span',[duration(active.time),dollars(active.cost),size(active.size)].join(' · ')),
          h('small',active.reason||(active.front?'On the frontier':'Off the frontier'))])
      ])]),
      note(plotted.length+' of '+items.length+' models plotted. The table includes all results. A model qualifies when no eligible competitor matches or beats it on both axes and improves at least one.'),
      table('Combined scores · '+batch.tasks.length+' tasks',['Model','Total','Frontier','Time','Cost (USD)','Parameters','Perfect','Coverage','Attempts'],
        items.map(r=>[pick(r),sortable(r.score,points(r)),r.front?h('b',{class:'gain'},'Yes'):status(r),
          sortable(r.time,duration(r.time)),sortable(r.cost,dollars(r.cost)),
          sortable(r.size,r.sizeSource?h('a',{href:r.sizeSource,target:'_blank',rel:'noopener noreferrer',title:'Model documentation'},size(r.size)):size(r.size)),
          r.perfect,r.cells.size+' / '+batch.tasks.length,r.n])),
      note('Repeated attempts use the mean score, median agent time and mean reported cost for each task. The totals add those values across tasks. A missing submission earns zero. A missing task leaves the total blank. Perfect counts tasks with 9/9 on every attempt.'),
      note('Sizes use nominal total parameters from the model name or linked documentation. Memory use also depends on quantization, context and runtime. Costs may omit interrupted requests.'),
      table('Challenge breakdown · '+active.model,['Challenge','Score','Attempts','Time','Cost (USD)','Stop','Recording'],taskRows)
    ];
  }
  function frontier(groups){
    const stage=list(groups,selected);
    const filters=tools(appChooser(),select('Harness',stage?.id,groups.filter(g=>g.apps[app.value]).map(pair),id=>{selected.value=id;focus.value=''}));
    if(!stage)return [filters,empty('No attempts recorded for this challenge.')];
    const items=calc.frontier(stage,app.value);
    const plotted=items.filter(m=>m.submitted&&m.time>0);
    const max=Math.max(5,Math.ceil(Math.max(...plotted.map(r=>r.time),0)/5000)*5);
    const x=t=>44+590*t/1000/max,y=r=>260-r.score*25;
    const marks=[];
    for(let i=0;i<=5;i++)marks.push(h('text',{x:x(max*i*200),y:285,'text-anchor':'middle'},max*i/5+'s'));
    marks.push(h('text',{x:340,y:315,'text-anchor':'middle',class:'chartUnit'},'Median elapsed time in seconds'));
    const edge=items.filter(r=>r.front).sort((a,b)=>a.time-b.time);
    marks.push(h('polyline',{class:'frontLine',points:edge.map(r=>x(r.time)+','+y(r)).join(' ')}));
    const active=items.find(r=>r.model===focus.value)||items[0];
    scatter(marks,items,plotted,active,r=>x(r.time),y,r=>fmt(r.score,2)+'/9 · '+seconds(r.time));
    return [filters,h('h2','Which models deliver more checks in less time?'),
      note('Higher and farther left is better. A model is on the frontier when no other eligible model is at least as fast and scores at least as well, with one strict advantage.'),
      h('div',{class:'trendLayout'},[
        plotted.length?chart('Speed and score frontier. Select a numbered point or a model below.',680,marks):empty('No timed submissions.'),
        h('div',{class:'trendKey'},[
          h('div',[h('b',{class:'legend kiosk'},edge.length+' on the frontier'),h('p','Choose a numbered point or model to inspect it.')]),
          h('div',[h('b',(items.indexOf(active)+1)+' · '+modelName(active.model)),
            h('strong',{class:'peak'},fmt(active.score,2)+' / 9'),
            h('span',seconds(active.time)+' median · '+active.n+(active.n===1?' attempt':' attempts')),h('p',active.front?'Frontier':!active.submitted?'No submission':'Off frontier')])
        ])
      ]),
      note('Each model needs a timed submission to qualify. Scores and times include all completed attempts, even those that stopped early. Session time includes tools and excludes private grading.'),
      table('Model results · '+stage.label,['Model','Frontier','Mean / 9','Median time','Submitted','Perfect','Median cost','Tool calls¹'],
        items.map((r,i)=>[btn((i+1)+' · '+r.model,()=>focus.value=r.model,{class:'reportLink','aria-pressed':r===active,'data-sort':r.model}),
          r.front?h('b',{class:'gain'},'Yes'):!r.submitted?'No submission':r.time==null?'Untimed':'No',fmt(r.score,2),seconds(r.time),
          r.submitted+'/'+r.n,r.perfect+'/'+r.n,value(r.cost,'cost'),fmt(r.tools)])),
      note('¹ Median tool calls per attempt. Reported cost may omit interrupted requests.')
    ];
  }
  function comparison(groups){
    const choices=groups.filter(g=>g.apps[app.value]);
    const a=list(groups,left,2),b=list(groups,right);
    const filters=tools(appChooser(),select('From',a?.id,choices.map(pair),x=>left.value=x),
      btn('Swap',()=>{left.value=b.id;right.value=a.id},{class:'usa-button usa-button--outline',disabled:!a||!b}),
      select('To',b?.id,choices.map(pair),x=>right.value=x));
    if(choices.length<2)return [filters,empty('Run a second condition or separate repeat attempts to compare.')];
    if(a===b)return [filters,empty('Choose two different conditions.')];
    const result=calc.compare(a,b,app.value);
    const cell=v=>!v?'—':!v.submitted?'No submission':fmt(v.score,2);
    const rubric=g=>g.rows.find(r=>r.app===app.value)?.rubric||'v1';
    return [filters,h('h2','What changed for the same models?'),
      rubric(a)!==rubric(b)?h('p',{class:'error'},'Grading rules changed from '+rubric(a)+' to '+rubric(b)+'. Regrade frozen submissions before attributing changes to the harness.'):null,
      summary([['Mean change / 9',delta(result.gain)],['Improved',String(result.wins)],['Tied',String(result.tied)],['Regressed',String(result.losses)],['Matched models',String(result.pairs)]]),
      note('Positive scores and shorter times are improvements. Each matched model counts once. A missing submission earns zero. A dash means there was no observation.'),
      table(labels[app.value]+' · '+a.label+' → '+b.label,['Model','Before / 9','After / 9','Score Δ','Before time','After time','Time Δ','Attempts A / B'],
        result.rows.map(r=>[modelCell(r.model),cell(r.a),cell(r.b),delta(r.delta),seconds(r.a?.time),seconds(r.b?.time),delta(r.timeDelta,true),
          (r.a?.n??'—')+' / '+(r.b?.n??'—')])),
      !result.pairs?empty('These conditions have no matching models.'):null
    ];
  }
  function challenges(groups){
    const ids=['password','reader'];
    const eligible=groups.filter(g=>ids.every(id=>g.apps[id]));
    const stage=eligible.find(g=>g.id===boardId.value)||eligible.at(-1);
    if(!stage)return [empty('Run both Python challenges in one condition for paired totals. Cross-tabs includes partial results.')];
    const earlier=groups.filter(g=>g.order<stage.order&&(g.apps.dating||g.apps.kiosk));
    const prior=earlier.find(g=>g.id===historyId.value);
    const entries=calc.challengeScores(groups,stage,ids,prior?.id);
    const stats=calc.stats(stage.rows.filter(r=>ids.includes(r.app)));
    const grade=v=>!v?'—':!v.submitted?(v.errors?'Error':'Missing'):h('strong',{class:v.score===9?'gain':v.score===0?'loss':''},fmt(v.score,2));
    const byCheck=ids.flatMap(id=>{
      const rows=stage.rows.filter(r=>r.app===id);
      const tests=rows.find(r=>r.checkNames)?.checkNames;
      if(!tests)return [];
      const submitted=rows.filter(r=>r.passed?.length===tests.length);
      return [table(labels[id]+' · checks passed',['Check','All attempts','Submitted programs'],
        tests.map((name,i)=>{
          const n=submitted.filter(r=>r.passed[i]).length;
          return [name,n+' / '+rows.length,submitted.length?n+' / '+submitted.length:'—'];
        }))];
    });
    return [tools(select('Python pair',stage.id,eligible.map(pair),id=>boardId.value=id),
      earlier.length?select('Historical results',prior?.id||'',[['','All earlier attempts'],...earlier.map(pair)],id=>historyId.value=id):null),
      h('h2','Password generator and CLI reader'),
      summary([['Checks passed',stats.points+' / '+stats.n*9],['Perfect',stats.perfect+' / '+stats.n],['No submission',stats.n-stats.submitted],['Median time',seconds(stats.time)]]),
      table('Scores by model · '+stage.label,['Model','Password / 9','Reader / 9','Pair / 18','Median time','Earlier Second Date / 9','Earlier Kiosk / 9'],
        entries.map(e=>[modelCell(e.model),...e.cells.map(grade),h('strong',fmt(e.total,2)),seconds(e.time),...e.previous.map(v=>v?fmt(v.score,2):'—')])),
      note('Only the two new Python tasks count toward the total and median time. Missing submissions earn zero. Error means a failed run with no submission. A dash means no observation. Repeats are averaged per challenge.'),
      note('The last two columns show mean checks on Second Date and Kiosk under earlier harness versions. Use Historical results to isolate a condition. Each challenge has its own checks.'),
      ...(byCheck.length?[h('h2','Which checks separated the models?'),note('For this pilot, programs that rejected every option could still earn points for rejecting invalid input. The submitted column excludes attempts with no program to grade.')]:[]),
      ...byCheck
    ];
  }
  const evidence=ref('');
  const huntMetric=ref('score');
  const huntLabels={score:'Exact answers',fileHits:'Correct paths',toolCalls:'Tool calls',failed:'Failed calls',repeats:'Repeated requests',
    readRepeats:'Repeated read_file calls',outputBytes:'Tool output bytes',firstPathMs:'Time to first path',inputTokens:'Input tokens',
    outputTokens:'Output tokens',cost:'Reported cost',stopReason:'Stop reason'};
  function huntValue(r){
    const key=huntMetric.value;
    if(key==='score')return r.score+'/9 · '+seconds(r.elapsedMs);
    const v=r.hunt?.[key]??r[key];
    if(v==null)return '—';
    if(key==='cost')return '$'+v.toFixed(5);
    if(key==='fileHits')return v+'/9';
    if(key==='firstPathMs')return seconds(v);
    return v.toLocaleString();
  }
  function huntAnalysis(entries,titles){
    const byTool=Object.keys(titles).map(id=>entries.filter(r=>r.app===id&&r.hunt));
    const questions=['Entry point','Largest file','Definition','Both callers','Default fee','Rush override','Unused option','Error condition','Threshold bug'];
    const totals=byTool.map((rs,i)=>{
      const sum=f=>rs.reduce((n,r)=>n+f(r),0);
      const score=sum(r=>r.score);
      return [Object.values(titles)[i],rs.length,sum(r=>r.hunt.answered?1:0),sum(r=>r.hunt.fileHits),
        score,score?fmt(sum(r=>r.toolCalls)/score):'—',sum(r=>r.hunt.failed),sum(r=>r.hunt.repeats)];
    });
    return [
      table('Navigation and citation accuracy',['Menu','Attempts','Replies','Paths right','Exact','Calls per point','Failed calls','Repeats'],totals),
      note('Paths right counts answers with the correct file paths, ignoring line numbers. The caller question still needs two references. Repeats count identical tool requests within a session. Calls per point includes work on failed attempts.'),
      table('Correct references by question',['Question',...Object.values(titles)],questions.map((q,i)=>[q,...byTool.map(rs=>rs.length?rs.filter(r=>r.hunt.passed[i]).length+' / '+rs.length:'—')])),
      note('Provider errors are excluded from these scores. A deadline without a reply earns zero and can reflect provider latency. Time to first path measures the first successful tool result that names a project file or reads it by path. Provider token counts include repeated context. Tool output uses UTF-8 bytes.')
    ];
  }
  const huntBatch=ref(''),huntBase=ref('');
  rememberFilters({precision,allowance,capacity,baseRun,repeatTask,suite:suiteId,axis,floor,zoom,source,app,model,metric,matched,separate,left,right,layout,selected,focus,order,boardId,historyId,evidence,huntMetric,huntBatch,huntBase},['source']);
  function matchedTable(pairs,titles){
    function values(label,rs){
      const total=key=>rs.reduce((v,r)=>v+r[key],0);
      return [label,rs.length,fmt(total('before')),fmt(total('after')),delta(total('change')),
        rs.filter(r=>r.change>0).length,rs.filter(r=>r.change<0).length];
    }
    return table('Matched model and menu scores · same layout only',
      ['Menu','Pairs','Comparison points','Selected points','Change','Higher','Lower'],[
        ...Object.entries(titles).map(([id,label])=>values(label,pairs.filter(r=>r.app===id))),
        values('All matched pairs',pairs)]);
  }
  function commandReport(hunt=false){
    const titles=hunt?huntTitles:shellTitles;
    const pool=demoSite?(hunt?window.datasetSpud.hunt:window.datasetSpud.shells):rows.value.filter(r=>Object.hasOwn(titles,r.app));
    if(error.value)return h('p',{role:'alert'},error.value);
    if(loading.value)return note('Loading recordings…');
    const batches=hunt?calc.huntBatches(pool):[];
    const selectedBatch=batches.find(b=>b.id===huntBatch.value)||batches.find(b=>b.rubric?.endsWith('-a'))||batches[0];
    const other=batches.filter(b=>b!==selectedBatch&&b.rubric===selectedBatch.rubric);
    const earlier=other.find(b=>b.id===huntBase.value)||other[0];
    const pairs=calc.huntPairs(earlier,selectedBatch);
    const entries=selectedBatch?.items||pool;
    const names=Object.keys(titles);
    const all=new Map();
    for(const r of entries){
      const key=JSON.stringify([r.model,r.provider,r.revision,r.rubric,r.tuning,r.seconds,r.adaptive]);
      if(!all.has(key))all.set(key,[]);
      all.get(key).push(r);
    }
    const groups=[...all.values()].sort((a,b)=>a[0].model.localeCompare(b[0].model));
    const cell=r=>{
      const label=hunt?huntValue(r):(r.score==null?'No submission':r.score+'/9')+' · '+seconds(r.elapsedMs);
      const detail=hunt&&huntMetric.value==='score'&&r.stopReason!=='answered'?h('small',{class:'stopLabel'},r.stopReason):null;
      const value=r.recording?
        h('a',{href:'#/viewer/bench/'+encodeURIComponent(r.recording),title:hunt?'Open transcript and investigation files':'Open transcript and final code'},label):label;
      return h('div',{class:hunt&&huntMetric.value==='score'?'huntScore '+(r.score===9?'perfect':r.score===0?'zero':''):''},[value,detail]);
    };
    const menu=h('div',{class:'reportHead'},[h('h2',hunt?'Scavenger hunt':'Shell benchmarks'),demoSite?note(hunt?'Offline scores · Sprints 53 and 58 · OpenRouter':'Offline scores · Sprint 51 · OpenRouter'):[btn('Refresh',refresh,{class:'reportLink'}),link('bench','Run a benchmark')]]);
    if(!entries.length)return [menu,empty(hunt?'Run a Hunt challenge in Benchmarks.':'No shell runs yet. Choose Bash, PowerShell, Python -c or Node -e in Benchmarks.')];
    const totals=names.map(id=>{
      const rs=entries.filter(r=>r.app===id);
      const s=calc.stats(rs);
      return [titles[id],rs.length,s?s.points+' / '+(rs.length*9):'—',s?.perfect??'—',s?(hunt?rs.filter(r=>!r.hunt?.answered).length:rs.length-s.submitted):'—',seconds(s?.time)];
    });
    return [menu,
      note(hunt?'Explore the same parcel app with six different tool menus. Each of nine questions needs an exact path and line number. The two-caller question requires both references.':'Each model sums paid amounts by team on nine unseen ledgers. Shell v1 grades the last executed command. Shell v2 grades the last explicit submission after public sample checks.'),
      hunt?tools(select('Hunt cohort',selectedBatch.id,batches.map(b=>[b.id,b.label]),value=>{huntBatch.value=value;huntBase.value=''}),
        earlier?select('Compare with',earlier.id,other.map(b=>[b.id,b.label]),value=>huntBase.value=value):null,
        choose('Compare measure',huntMetric,Object.entries(huntLabels))):null,
      pairs.length?matchedTable(pairs,titles):null,
      table('Individual attempts · '+entries.length,['Model and build',...Object.values(titles)],groups.map(group=>[
        h('div',[modelCell(group[0].model),h('small',group[0].provider+' · '+String(group[0].revision).slice(0,8)+(group[0].rubric?' · '+group[0].rubric:'')+(group[0].tuning?.profile?' · '+group[0].tuning.profile:''))]),
        ...names.map(app=>{
          const picks=group.filter(r=>r.app===app);
          if(!picks.length)return '—';
          const key=hunt?huntMetric.value:'score';
          const values=picks.map(r=>r.hunt?.[key]??r[key]).filter(Number.isFinite);
          const sort=key==='stopReason'?picks.map(r=>r.stopReason).join(' '):
            values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
          return h('div',{'data-sort':sort},picks.map(cell));
        })
      ])),
      note((demoSite?'Private transcripts stay on the recording machine. ':hunt?'Select a score for the transcript and evidence. ':'Select a score to read the transcript and final code. ')+'Time includes the model and its tools, excluding independent grading. A dash means no graded attempt.'),
      table('All recorded attempts, including repeats',[hunt?'Tool menu':'Interpreter','Attempts','Checks passed','Perfect',hunt?'No reply':'No submission','Median time'],totals),
      ...(hunt?huntAnalysis(entries,titles):[]),
      note('Missing submissions count as zero. Different cohorts and small samples can distort these totals. Compare the same models and builds first.')
    ];
  }
  function recordings(groups,models){
    const study=source.value==='Bonsai study';
    const attempts=groups.slice().reverse().flatMap(g=>g.rows
      .filter(r=>(study||r.app===app.value)&&(!model.value||r.model===model.value))
      .map(r=>({r,label:g.label,level:recordingType(r)})));
    const rows=attempts.filter(item=>!evidence.value||item.level===evidence.value).map(({r,label,level})=>[
      study?labels[r.app]:modelCell(r.model),label+' · '+(r.rubric||'v1'),r.score==null?'Missing':r.score+'/9',seconds(r.elapsedMs),r.stopReason,
      recordingLabels[level],
      level==='scores'?'—':btn(level==='full'?'Read transcript':'Open in Session Viewer',()=>{
        try{viewBenchmark(r)}catch(e){error.value=e.message}
      },{class:'reportLink'})
    ]);
    const choices=Object.entries(recordingLabels).map(([key,name])=>[key,name+' ('+attempts.filter(a=>a.level===key).length+')']);
    return [
      study?note('Ternary Bonsai 2 9B · one before and after pair per challenge.'):null,
      tools(...(study?[]:[appChooser(),choose('Model',model,[['','All models'],...models.map(m=>[m,m])])]),
        choose('Recording detail',evidence,[['','All recordings and scores'],...choices])),
      note(demoSite?'This offline demo has public replays and scores. Open the installed app on the recording machine for transcripts and code.':
        'Full sessions include model inputs, replies and tool activity. Older runs may still have submitted files.'),
      rows.length?table((study?'All four challenges':labels[app.value])+' · individual attempts',[study?'Challenge':'Model','Harness','Grade','Elapsed','Stop','Evidence','Recording'],rows):
        empty('No matching recordings. Try a different data source or recording detail.')
    ];
  }
  function matrix(groups){
    const shapes={stages:'Models by harness',tasks:'Models by challenge',stops:'Stop reasons by harness'};
    const stage=list(groups,selected);
    const tasks=layout.value==='tasks',stops=layout.value==='stops';
    const scoped=groups.filter(g=>g.apps[app.value]);
    const columns=tasks?Object.entries(labels).filter(([id])=>stage?.apps[id]).map(([id,label])=>({id,label,cells:stage?.apps[id]||new Map()})):
      scoped.map(g=>{
        if(!stops)return {...g,cells:g.apps[app.value]};
        const cells=new Map();
        for(const r of g.rows.filter(r=>r.app===app.value)){
          const key=r.stopReason||'unknown';
          if(!cells.has(key))cells.set(key,{n:0});
          cells.get(key).n++;
        }
        return {...g,cells};
      });
    const models=[...new Set(columns.flatMap(g=>[...g.cells.keys()]))];
    const key=stops?'n':metric.value;
    const target=columns.find(g=>g.id===order.value);
    const measures=Object.entries(names).filter(([k])=>k!=='granite'||groups.some(g=>g.rows.some(r=>r.graniteMs!=null)));
    const filters=tools(choose('Layout',layout,Object.entries(shapes)),
      tasks?select('Harness',stage?.id,groups.map(pair),id=>{selected.value=id;app.value=groups.find(g=>g.id===id).rows[0].app}):appChooser(),
      stops?null:choose('Measure',metric,measures),
      select('Order by',target?.id||'',[['',stops?'Stop reason':'Model name'],...columns.map(pair)],x=>order.value=x));
    if(!models.length)return [filters,empty('No results for this challenge.')];
    const costLike=['time','tools','cost','errors','deadlines','granite'].includes(key);
    const lookup=(col,m)=>col.cells.get(m)??(stops?{n:0}:null);
    models.sort((a,b)=>{
      if(!target)return a.localeCompare(b);
      const x=lookup(target,a)?.[key],y=lookup(target,b)?.[key];
      if(x==null||y==null)return Number(x==null)-Number(y==null)||a.localeCompare(b);
      return (x-y)*(costLike?1:-1)||a.localeCompare(b);
    });
    const all=columns.flatMap(g=>[...g.cells.values()].map(v=>v[key])).filter(Number.isFinite);
    const min=stops?0:Math.min(...all),max=Math.max(...all);
    const cell=v=>{
      if(v?.[key]==null)return '—';
      const n=v[key],rank=max===min?0.5:(n-min)/(max-min);
      const level=Math.round(4*(costLike?1-rank:rank));
      return h('span',{class:'heat level'+level,'data-sort':n,title:stops?null:v.n+' attempts · '+v.submitted+' submitted'},value(n,key)+(key==='score'&&!v.submitted?' *':''));
    };
    return [filters,h('h2',shapes[layout.value]),
      note(stops?'Counts include every completed attempt. The stop reason is independent of the grade.':
        'Darker cells indicate '+(costLike?'lower':'higher')+' values across this table. * No submission. A dash means the measurement is unavailable.'),
      table((tasks?stage.label:labels[app.value])+' · '+names[key],[stops?'Stop reason':'Model',...columns.map(g=>g.label)],
        models.map(m=>[stops?m.replaceAll('_',' '):modelCell(m),...columns.map(g=>cell(lookup(g,m)))]))];
  }
  return ()=>{
    const sources=[...new Set(rows.value.map(sourceKey))];
    if(sources.includes('My runs · openrouter'))sources.push(combined);
    const data=source.value===combined?calc.combinedRows(rows.value):rows.value.filter(r=>sourceKey(r)===source.value);
    const groups=calc.stages(data,separate.value);
    const models=[...new Set(data.map(r=>r.model))].sort();
    const suite=view.value==='Combined frontier';
    const charts={'Hardware fit':()=>hardware(models),'Harness gains':()=>gains(data),Reliability:()=>reliability(data),
      'Capability waterfall':()=>evidenceCharts(data,false),'Solution timing':()=>evidenceCharts(data,true)};
    const chartReport=charts[view.value];
    const tabs=h('div',{class:'reportTabs',role:'group','aria-label':'Analytics reports'},
      modes.map(name=>btn(name,()=>{
        const report=Object.keys(routes.reports).find(k=>routes.reports[k]===name);
        if(view.value===name)return;
        const q=routeParams();
        if(studyLink||suite)q.source=source.value;
        if(localReports.includes(report)&&!q.source&&sources.includes('My runs · openrouter')){
          source.value='My runs · openrouter';
          q.source=source.value;
        }
        history.pushState(null,'',routes.format('analytics/'+report,q));
        destination.value=routes.parse(location.hash,demoSite);
        view.value=name;
      },{'aria-pressed':name===view.value})));
    if(['Shell benchmarks','Scavenger hunt'].includes(view.value))return panel('Benchmark analytics',[h('section',{class:'analytics'},[tabs,commandReport(view.value==='Scavenger hunt')])]);
    if(view.value==='Milestones')return panel('Benchmark analytics',[h('section',{class:'analytics'},[tabs,h(MilestoneReport)])]);
    if(view.value==='Tool outcomes')return panel('Benchmark analytics',[
      h('section',{class:'analytics'},[tabs,h(ToolReport)])
    ]);
    return panel('Benchmark analytics',[
      h('section',{class:'analytics'},[
        h('div',{class:'reportHead'},[
          h('strong',[count(data.length,'attempt'),count(models.length,'model'),count(groups.length,'condition')].join(' · ')),
          sources.length>1?select('Data',source.value,sources.map(s=>[s,s]),s=>{
            source.value=s;model.value='';focus.value='';metric.value='score';order.value='';baseRun.value='';repeatTask.value='';suiteId.value='';
            app.value=Object.keys(labels).find(id=>rows.value.some(r=>includes(r,s)&&r.app===id))||'kiosk';
          }):h('span','Published · OpenRouter'),
          !demoSite?btn('Refresh',refresh,{class:'reportLink',disabled:loading.value}):null,
          btn('Export data CSV',()=>download(data),{class:'reportLink',disabled:!data.length})
        ]),
        source.value==='Bonsai study'?note('One attempt per task and version. Both CLI programs use v2 grading. The Repairs run made no automatic argument repairs. Open Recordings for the evidence.'):!suite&&!chartReport&&source.value!=='Published'?toggle('Separate repeat attempts per model and challenge',separate):null,
        tabs,
        error.value?h('p',{class:'error'},error.value):loading.value?note('Loading benchmark summaries…'):
          chartReport?chartReport():suite?combinedFrontier(data):view.value==='Harness trends'?trends(groups,models):view.value==='Model frontier'?frontier(groups):
          view.value==='Compare runs'?comparison(groups):view.value==='Cross-tabs'?matrix(groups):view.value==='Challenge scores'?challenges(groups):recordings(groups,models),
        h('div',{class:'method'},[
          h('b','Reading these results'),
          h('p','Nine acceptance checks per attempt. Kiosk grades storage behavior only. A missing submission earns zero. Perfect means 9/9 even if the agent hit a limit.'),
          (source.value==='Published'||source.value===combined)?h('p','Published OpenRouter runs include 130 replays and 10 earlier Second Date scores from sprint 6. One attempt per model and condition.'):null,
          source.value!=='Published'&&source.value!=='Bonsai study'?h('p','Completed runs only. Builds follow their first recorded attempt. Repeated attempts share a cell unless separated. Unknown revisions lack build metadata.'):null,
          excluded.value?h('p',excluded.value+' running, cancelled or failed jobs excluded from personal results.'):null,
          !demoSite&&!sources.some(s=>s.startsWith('My runs'))?h('p','Your own results will appear in the data selector after a benchmark finishes.'):null
        ])
      ])
    ]);
  };
}};
