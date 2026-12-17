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
  return {huntBatches,huntPairs,stats,stages,trend,compare,frontier,csv,combinedRows,challengeScores};
}
if(typeof module!=='undefined')module.exports=benchmarkAnalytics();

if(typeof window!=='undefined')pages.analytics={setup(){
  const calc=benchmarkAnalytics();
  const studyLink=destination.value.path==='analytics/bonsai';
  const rows=ref([]),excluded=ref(0),error=ref(''),loading=ref(true),source=ref(studyLink?'Bonsai study':'Published');
  const modes=['Harness trends','Model frontier','Compare runs','Cross-tabs','Challenge scores','Recordings','Tool outcomes','Shell benchmarks',...(!demoSite||window.datasetSpud?.hunt?['Scavenger hunt']:[]),'Milestones'];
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
  const modelCell=m=>h('span',{class:'modelName',title:m},[modelName(m),h('small',m.slice(0,-modelName(m).length).replace(/[\\/]$/,''))]);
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
  const table=(caption,head,body)=>h('div',{class:'dataScroll',tabindex:0,role:'region','aria-label':caption},[
    h('table',[h('caption',caption),h('thead',h('tr',head.map(item=>h('th',{scope:'col'},item)))),
      h('tbody',body.map(cells=>h('tr',cells.map((item,i)=>i?h('td',item):h('th',{scope:'row'},item)))))])
  ]);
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
  function chart(title,width,children){
    return h('div',{class:['reportPlot',width>800?'widePlot':'']},[h('svg',{viewBox:'0 0 '+width+' 326',width,height:326,role:'group','aria-label':title},[
      h('title',title),
      ...[0,1,2,3,4,5,6,7,8,9].flatMap(n=>[
        h('line',{class:'gridLine',x1:42,x2:width-30,y1:260-n*25,y2:260-n*25}),
        h('text',{x:27,y:265-n*25,'text-anchor':'end'},String(n))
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
    // Keep the true data coordinates. Offset only overlapping number labels.
    const positions=new Map();
    for(const r of plotted){
      const px=x(r.time),py=y(r);
      let point;
      for(let ring=0;ring<12&&!point;ring++){
        const count=ring?ring*6:1;
        for(let i=0;i<count;i++){
          const a=2*Math.PI*i/count,cx=px+ring*28*Math.cos(a),cy=py+ring*28*Math.sin(a);
          if(cx<40||cx>655||cy<21||cy>262||[...positions.values()].some(p=>Math.hypot(p.cx-cx,p.cy-cy)<27))continue;
          point={cx,cy};break;
        }
      }
      positions.set(r,point||{cx:px,cy:py});
      if(point&&(point.cx!==px||point.cy!==py))marks.push(h('line',{class:'leader',x1:px,y1:py,x2:point.cx,y2:point.cy}),h('circle',{cx:px,cy:py,r:3}));
    }
    const picks=plotted.slice().sort((a,b)=>Number(a===active)-Number(b===active));
    for(const r of picks){
      const {cx,cy}=positions.get(r);
      const label=r.model+' · '+fmt(r.score,2)+'/9 · '+seconds(r.time);
      const pick=()=>focus.value=r.model;
      marks.push(h('g',{class:['scatter',r.front?'onEdge':'',r===active?'picked':''],role:'button',tabindex:0,'aria-label':label,
        onClick:pick,onKeydown:e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();pick()}}},[
        h('title',label),h('circle',{cx,cy,r:r===active?13:10}),
        h('text',{x:cx,y:cy+4,'text-anchor':'middle'},String(items.indexOf(r)+1))
      ]));
    }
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
        items.map((r,i)=>[btn((i+1)+' · '+r.model,()=>focus.value=r.model,{class:'reportLink','aria-pressed':r===active}),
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
  rememberFilters({source,app,model,metric,matched,separate,left,right,layout,selected,focus,order,boardId,historyId,evidence,huntMetric,huntBatch,huntBase});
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
          return picks.length?h('div',picks.map(cell)):'—';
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
      return h('span',{class:'heat level'+level,title:stops?null:v.n+' attempts · '+v.submitted+' submitted'},value(n,key)+(key==='score'&&!v.submitted?' *':''));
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
    const index=modes.indexOf(view.value);
    const tabs=h('div',{class:'reportTabs',role:'group','aria-label':'Analytics reports'},
      modes.map(name=>btn(name,()=>{
        const report=Object.keys(routes.reports).find(k=>routes.reports[k]===name);
        if(view.value===name)return;
        const q=routeParams();
        if(studyLink)q.source=source.value;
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
            source.value=s;model.value='';focus.value='';metric.value='score';order.value='';
            app.value=Object.keys(labels).find(id=>rows.value.some(r=>includes(r,s)&&r.app===id))||'kiosk';
          }):h('span','Published · OpenRouter'),
          !demoSite?btn('Refresh',refresh,{class:'reportLink',disabled:loading.value}):null,
          btn('Export data CSV',()=>download(data),{class:'reportLink',disabled:!data.length})
        ]),
        source.value==='Bonsai study'?note('One attempt per task and version. Both CLI programs use v2 grading. The Repairs run made no automatic argument repairs. Open Recordings for the evidence.'):source.value!=='Published'?toggle('Separate repeat attempts per model and challenge',separate):null,
        tabs,
        error.value?h('p',{class:'error'},error.value):loading.value?note('Loading benchmark summaries…'):
          index===0?trends(groups,models):index===1?frontier(groups):index===2?comparison(groups):index===3?matrix(groups):index===4?challenges(groups):recordings(groups,models),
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
