'use strict';
// Portable controls accept Vue's h or the small DOM adapter in renderViewer.
function detailSelector(h,full,change){
  return h('div',{class:'density',role:'group','aria-label':'Detail level'},[false,true].map(value=>
    h('button',{type:'button','aria-pressed':String(full===value),onClick:()=>change(value)},value?'Show all':'Compact')));
}
function sortControl(h,title,select){
  return h('button',{type:'button',title:'Sort by '+title+' · ascending, descending, original order',onClick:select},title);
}
// Shared with the Vue reports and embedded in the offline session viewer.
function makeTableSort(){
  const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  function key(value){
    if(value==null||typeof value==='number')return value;
    const label=String(value).trim();
    const s=label.split(' · ')[0].trim().replaceAll('−','-');
    if(/^(?:|—|Unknown|Missing|No submission|Unavailable|Provider error)$/i.test(s))return null;
    const time=/^(?:(\d+)m\s*)?([+-]?[\d.]+)\s*(ms|s)$/.exec(s);
    if(time)return Number(time[1]||0)*60000+Number(time[2])*(time[3]==='ms'?1:1000);
    const fraction=/^([\d.]+)\s*\/\s*([\d.]+)$/.exec(s);
    if(fraction&&Number(fraction[2]))return fraction[1]/fraction[2];
    const number=/^[$#]?([+-]?[\d,]+(?:\.\d+)?)(?:%|B| \*)?$/.exec(s);
    return number?Number(number[1].replaceAll(',','')):label;
  }
  function order(rows,column,direction,read=x=>x){
    const indices=rows.map((_,i)=>i);
    if(!direction||column<0)return indices;
    const keys=rows.map(row=>key(read(row[column])));
    return indices.sort((i,j)=>{
      const a=keys[i],b=keys[j];
      if(a==null||b==null)return Number(a==null)-Number(b==null);
      if(typeof a!==typeof b)return typeof a==='number'?-1:1;
      return direction*(typeof a==='number'?a-b:collator.compare(a,b));
    });
  }
  const next=(sort,i)=>({column:i,direction:i!==sort.column||!sort.direction?1:sort.direction===1?-1:0});
  const state=(sort,i)=>sort.column===i&&sort.direction?(sort.direction===1?'ascending':'descending'):undefined;
  return {order,next,state};
}
// The same DOM renderer runs inside Vue and in a portable, offline session website.
// Treat every string in the transcript as text, including Markdown and filenames.
function renderViewer(root,data,trace,initial={},navigate){
  const tasks=trace.analyse(data.events);
  const modes=['Overview','Run map','Timeline','Failures','Files','Statistics','Raw events'];
  const files=data.benchmark?.blocks?.filter(b=>b.label.startsWith('Submission · ')||b.label.startsWith('Investigation file · '))||[];
  const hunt=files.some(f=>f.label.startsWith('Investigation file · '));
  const fileTab=hunt?'Investigation files':'Final code';
  if(data.benchmark)modes.unshift('Benchmark');
  if(files.length)modes.unshift(fileTab);
  if(!data.benchmark?.compact)modes.unshift('Transcript');
  let compact=false;
  let current=tasks.length-1,mode=modes[0],query='';
  function el(tag,cls,...children){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    node.append(...children);
    return node;
  }
  const text=(tag,value)=>el(tag,'',String(value??''));
  function action(label,fn,cls){
    const node=el('button',cls,label);
    node.type='button';
    node.onclick=fn;
    return node;
  }
  function dom(tag,props,children){
    const node=el(tag,'',...[children].flat());
    for(const [name,value] of Object.entries(props)){
      if(name==='onClick')node.onclick=value;
      else node.setAttribute(name,value);
    }
    return node;
  }
  const heading=label=>text('h3',label);
  function chart(value,max,caption,tone='blue'){
    const ns='http://www.w3.org/2000/svg';
    const plot=document.createElementNS(ns,'svg');
    plot.setAttribute('viewBox','0 0 500 18');
    plot.setAttribute('preserveAspectRatio','none');
    plot.setAttribute('role','img');
    plot.setAttribute('aria-label',caption);
    const bar=document.createElementNS(ns,'rect');
    bar.setAttribute('width',String(Math.max(0,Math.min(500,500*value/(max||1)))));
    bar.setAttribute('height','18');
    bar.setAttribute('class',tone);
    plot.append(bar);
    return plot;
  }
  function table(labels,rows){
    const sorter=makeTableSort(),head=el('tr');
    let sort={column:-1};
    const t=el('table','sortable',el('thead','',head));
    const body=el('tbody');
    const cells=rows.map(row=>el('tr','',...row.map(x=>text('td',x))));
    labels.forEach((label,i)=>{
      const th=el('th');
      th.scope='col';
      th.append(sortControl(dom,label,()=>{
        sort=sorter.next(sort,i);
        for(const col of head.children)col.removeAttribute('aria-sort');
        if(sort.direction)th.setAttribute('aria-sort',sorter.state(sort,i));
        body.replaceChildren(...sorter.order(rows,sort.column,sort.direction).map(j=>cells[j]));
      }));
      head.append(th);
    });
    body.append(...cells);
    t.append(body);
    return el('div','scrollTable',t);
  }
  const calls=t=>t.rows.filter(r=>r.e.kind==='tool');
  const descriptor=r=>trace.describe(r);
  const taskId=t=>t.rows.find(r=>r.e.kind==='task')?.e.seq||t.rows[0]?.e.seq;
  const publish=()=>navigate?.({task:taskId(tasks[current]),mode});
  function jump(row,restore=false){
    if(!restore&&navigate&&row.e.seq){navigate({event:row.e.seq});return}
    mode='Timeline';query='';draw();
    const node=root.querySelector('[data-row="'+row.index+'"]');
    node?.focus({preventScroll:true});node?.scrollIntoView({block:'center'});
  }
  function formatted(label,body){
    const pre=el('pre');
    if(['Diff','Saved file'].includes(label)){
      for(const line of body.split('\n'))pre.append(el('span',line.startsWith('+ ')?'plus':line.startsWith('- ')?'minus':'',line+'\n'));
    }else pre.textContent=body;
    return el('div','',text('b',label),pre);
  }
  function record(row,raw=false){
    const {e,req}=row;
    const info=raw?{title:'#'+e.seq+' · '+e.kind,bad:e.ok===false,blocks:[{label:'',text:JSON.stringify(e,null,2)}]}:descriptor(row);
    if(!info)return;
    const entry=el('article',info.bad?'bad':'',el('h4','',info.title+' · +'+trace.ms(row.time)));
    if(!raw&&trace.stepHelp(e))entry.firstChild.append(trace.stepTip(e));
    entry.dataset.row=row.index;entry.tabIndex=-1;
    if(!raw&&req&&(!['Transcript','Timeline'].includes(mode)||query)){
      const args=trace.callArgs(req,req.args);
      if(args)entry.append(formatted('Arguments',args));
    }
    for(const b of info.blocks){
      if(mode==='Transcript'&&compact&&!info.bad&&['Provider reasoning','Call','What happened','Harness instructions','Bytes','Project'].includes(b.label))continue;
      entry.append(formatted(b.label,b.text));
    }
    if(!raw)entry.dataset.kind=e.kind;
    return entry;
  }
  function overview(t,body){
    const task=t.rows.find(r=>r.e.kind==='task'),model=t.rows.find(r=>r.e.kind==='model');
    if(task)body.append(text('p',task.e.text));
    if(model)body.append(text('p','Model · '+model.e.id));
    const boxes=[['Elapsed',trace.ms(t.elapsed)],['Model wait',t.model?trace.ms(t.model):'—'],['First save',trace.ms(t.first)],
      ['Failed calls',t.failed+' / '+t.tools],['Saves',t.saves],['After last save',t.last==null?'—':trace.ms(t.elapsed-t.last)]];
    body.append(el('div','measures',...boxes.map(([label,value])=>el('div','',text('span',label),text('strong',value)))));
    if(t.granite){
      body.append(heading('Same work on Granite'),text('p',trace.projection(t.granite)));
      if(Number.isFinite(t.granite.ms)){
        const max=Math.max(t.granite.ms,t.granite.elapsedMs);
        for(const [label,value] of [['Actual',t.granite.elapsedMs],['Granite estimate',t.granite.ms]])
          body.append(el('div','meter',text('b',label),chart(value,max,label+' '+trace.ms(value)),text('strong',trace.ms(value))));
      }
    }
    body.append(heading('Where the time went'));
    for(const [label,value,color] of [['Model requests',t.model,'blue'],['Worker jobs',t.worker,'green'],['Other elapsed time',Math.max(0,t.elapsed-t.worker-t.model),'gray']]){
      if(!value)continue;
      body.append(el('div','meter',text('b',label),chart(value,t.elapsed,label+' '+trace.ms(value),color),text('span',trace.ms(value))));
    }
    body.append(text('p','Model time includes transport and prompt processing. Worker time includes startup. Missing timings count toward other elapsed time.'));
    const failed=calls(t).filter(r=>!r.e.ok);
    if(failed.length){
      body.append(heading('What failed'));
      for(const r of failed)body.append(action('#'+r.e.id+' · '+r.e.name+' · '+r.status+' · '+(r.e.target||''),()=>jump(r),'failureLink'));
    }
    const change=t.rows.findLast(r=>r.e.kind==='change'||r.e.kind==='restore'||r.e.kind==='edit'||r.snapshot);
    const answer=t.rows.findLast(r=>r.e.kind==='answer');
    if(t.largest>1)body.append(el('p','batchNote','Largest batch · '+t.largest+' calls requested at once. Only later model replies could take those results into account. ',action('See run map',()=>{mode='Run map';draw()})));
    if(change)body.append(heading('Last recorded change'),record(change));
    if(t.failures.length)body.append(heading('Unresolved checks'),...t.failures.map(r=>record(t.rows.find(row=>row.e===r))));
    if(answer)body.append(heading('What the model said'),record(answer));
  }
  function map(t,body){
    const replies=[];
    let lane;
    for(const row of t.rows){
      if(row.e.kind==='usage'||row.e.kind==='response'&&row.e.failed){
        lane={row,steps:[],ms:row.ms??row.e.ms};replies.push(lane);
      }
      if(['tool','repair','reused','skipped','stage','warning','recommendation','answer','check','restore'].includes(row.e.kind)){
        if(!lane){lane={steps:[]};replies.push(lane)}
        lane.steps.push(row);
      }
    }
    body.append(heading('Reply by reply'),text('p','Bars show request duration relative to the slowest reply. Each row groups work triggered by one model reply. Within a batch the model cannot see earlier results until the next request. Select a step for its evidence.'));
    const max=replies.reduce((n,x)=>Math.max(n,x.ms||0),0);
    for(const {row,ms,steps} of replies){
      const tools=steps.filter(r=>r.e.kind==='tool');
      const label=row?'Reply '+row.e.turn:'Before replies';
      const line=el('section','lane',el('div','meter',text('b',label),chart(ms||0,max,label+' · '+trace.ms(ms)),text('strong',trace.ms(ms))));
      if(row)line.append(text('p',(row.e.output??'—')+' output tokens · '+tools.length+' calls · '+tools.filter(r=>!r.e.ok).length+' failed'));
      const s=row?.summary;
      if(s?.requested>1)line.append(text('p',s.requested+' requested · '+s.dispatched+' dispatched · '+s.rejected+' rejected · '+s.reused+' reused · '+s.skipped+' skipped'));
      else if(steps.some(r=>r.e.kind==='skipped'))line.append(text('p',steps.filter(r=>r.e.kind==='skipped').length+' skipped'));
      const flow=el('div','steps');
      for(const r of steps){
        const e=r.e;
        const label=e.kind==='tool'?'#'+e.id+' '+e.name+' · '+r.status:e.kind==='skipped'?'Skipped '+e.name:e.kind==='reused'?'Reused #'+e.prior:e.stage||e.kind;
        const step=action(label,()=>jump(r),descriptor(r).bad?'bad':e.changed?'saved':'');
        step.title=e.target||e.text||label;
        if(trace.stepHelp(e))flow.append(el('span','',step,trace.stepTip(e)));
        else flow.append(step);
      }
      line.append(flow);body.append(line);
    }
  }
  function statistics(t,body){
    const byTool=new Map();
    for(const {e,status} of calls(t)){
      const line=byTool.get(e.name)||{calls:0,failed:0,changed:0,same:0,ms:0};
      line.calls++;if(!e.ok)line.failed++;if(e.changed)line.changed++;if(status==='Unchanged')line.same++;
      line.ms+=e.ms||0;
      byTool.set(e.name,line);
    }
    body.append(heading('Task totals'),el('ul','',...trace.stats(t).map(x=>text('li',x))));
    body.append(heading('Failure rate by tool'));
    for(const [name,v] of byTool){
      const label=v.failed+' / '+v.calls;
      body.append(el('div','meter',text('b',name),chart(v.failed,v.calls,name+' · '+label+' failed','red'),text('span',label)));
    }
    body.append(heading('Tools'),table(['Tool','Calls','Failed','Changed','No change','Total incl. checks'],
      [...byTool].map(([name,v])=>[name,v.calls,v.failed,v.changed,v.same,trace.ms(v.ms)])));
    const progress=milestones.measure({events:t.rows.map(r=>r.e)});
    body.append(heading('Coding milestones'),text('p','First evidence in this task. A dash means no recorded evidence.'),
      table(['Milestone','Elapsed','Event'],Object.entries(milestones.labels).map(([key,label])=>{
        const point=progress.first[key];
        return [label,point?trace.ms(point.ms):'—',point?'#'+point.seq:'—'];
      })));
    body.append(heading('Model requests'),table(['Reply','Time','Input','Output','Effective tokens/s','Decode tokens/s'],
      t.rows.filter(r=>r.e.kind==='usage').map(({e,ms})=>[e.turn,trace.ms(ms),e.input??'—',e.output??'—',ms&&Number.isFinite(e.output)?(1000*e.output/ms).toFixed(1):'—',e.decodeTps??'—'])));
    const sum=key=>tasks.reduce((n,item)=>n+item[key],0);
    body.append(heading('Session totals'),text('p',tasks.length+' tasks · '+trace.ms(sum('elapsed'))+' recorded time · '+trace.ms(sum('model'))+' model time · '+
      sum('tools')+' tool calls · '+sum('failed')+' failed · '+sum('saves')+' saves'));
    body.append(heading('Across this session'),table(['Task','Elapsed','Model','Calls','Failed','Saves','Outcome'],
      tasks.map((x,i)=>[i+1,trace.ms(x.elapsed),trace.ms(x.model),x.tools,x.failed,x.saves,x.verdict])));
  }
  function listing(t,body){
    const input=el('input');
    input.type='search';input.value=query;input.placeholder='Find a path, tool, message or error';
    const list=el('div'),count=el('strong');
    body.append(heading(mode));
    const raw=mode==='Raw events';
    const show=()=>{
      const search=query.toLowerCase();
      list.replaceChildren();
      let n=0;
      for(const r of t.rows){
        const e=r.e;
        if(mode==='Transcript'&&compact&&!query&&!e.failed&&e.ok!==false&&['transition','execution','result','input','extracted','reused','skipped'].includes(e.kind))continue;
        if(mode==='Failures'&&!(e.ok===false||e.failed||['error','warning','recommendation'].includes(e.kind)||e.stage==='recover'))continue;
        if(mode==='Files'&&!(['edit','change','restore'].includes(e.kind)||['tool','skipped'].includes(e.kind)&&
          ['write_file','patch','apply_diff','apply_draft'].includes(e.name)))continue;
        if(search&&!JSON.stringify([e,r.req,r.snapshot]).toLowerCase().includes(search))continue;
        const item=record(r,raw);
        if(item){
          if(navigate&&e.seq){
            const jumpLink=action('#'+e.seq,()=>jump(r),'eventLink');
            jumpLink.title='Link to event #'+e.seq;
            jumpLink.setAttribute('aria-label',jumpLink.title);
            item.firstChild.append(' ',jumpLink);
          }
          list.append(item);n++;
        }
      }
      count.textContent=n+' records';
      if(!n)list.append(text('p',query?'No matching records.':'No records in this view.'));
    };
    if(mode==='Transcript'){
      const hasInputs=t.rows.some(r=>r.e.kind==='input');
      const prompt=data.benchmark?.blocks?.find(b=>b.label==='Specification');
      if(!hasInputs&&prompt)body.append(formatted('Benchmark task',prompt.text));
      if(data.benchmark&&!hasInputs)body.append(text('p','Partial recording. This run predates model-message capture. The tool history and any submitted files are still available.'));
      body.append(detailSelector(dom,!compact,full=>{
        compact=!full;draw();
        root.querySelector('.density [aria-pressed=true]').focus({preventScroll:true});
      }));
    }
    input.oninput=()=>{query=input.value;show()};
    if(mode==='Files')body.append(text('p','Saved changes, rejected edits, unchanged writes and restorations in order. The arguments show intent. Diffs show what was saved.'));
    if(raw)body.append(text('p','Private raw events include prompts, replies, file contents and tool results.'));
    body.append(el('div','filters',el('label','','Search ',input),count),list);show();
  }
  function draw(){
    root.replaceChildren();
    const t=tasks[current];
    const choose=el('select');
    tasks.forEach((item,i)=>{
      const prompt=item.rows.find(r=>r.e.kind==='task')?.e.text||'Recorded activity';
      choose.append(new Option((i+1)+' · '+String(prompt).slice(0,80),String(i)));
    });
    choose.value=String(current);
    choose.onchange=()=>{current=Number(choose.value);query='';draw();publish()};
    const tabs=el('div','modes');
    for(const name of modes){
      const tab=action(name,()=>{mode=name;query='';draw();publish();root.querySelector('[aria-pressed=true]').focus({preventScroll:true})});
      tab.setAttribute('aria-pressed',String(mode===name));tabs.append(tab);
    }
    const body=el('div','viewBody');
    root.append(el('h2','',data.title||'Session'),el('label','','Task ',choose),
      el('div','verdict'+(t.bad?' bad':''),(data.benchmark?'Session checks · ':'')+t.verdict+' · '+(t.reason||'No stop recorded')),tabs,body);
    const note=trace.coverage(tasks);
    if(note&&['Transcript','Timeline','Files','Failures'].includes(mode))body.append(text('p',note));
    const versions=data.benchmark?.blocks?.find(b=>b.label==='Grading versions');
    if(versions&&mode!=='Benchmark')body.append(text('p',versions.text));
    if(mode===fileTab&&hunt){
      body.append(heading('Files available to the model'));
      for(const item of files)body.append(el('article','',formatted(item.label,item.text.replace(/\n$/,'').split('\n').map((line,i)=>(i+1)+'  '+line).join('\n'))));
    }else if(mode===fileTab){
      body.append(heading('Files submitted for grading'),text('p','The final snapshot includes unchanged starter files. Files shows the edit history.'));
      for(const item of files)body.append(el('article','',formatted(item.label,item.text)));
    }else if(mode==='Benchmark'){
      body.append(heading(hunt?'Expected and reported evidence':'Independent grade and submitted files'));
      for(const item of data.benchmark.blocks)body.append(el('article',item.label.startsWith('FAIL')?'bad':'',formatted(item.label,item.text)));
    }else if(mode==='Overview')overview(t,body);
    else if(mode==='Run map')map(t,body);
    else if(mode==='Statistics')statistics(t,body);
    else listing(t,body);
  }
  function restore({event,task,mode:requested}){
    query='';
    const i=event?tasks.findIndex(t=>t.rows.some(r=>r.e.seq===event)):
      task?tasks.findIndex(t=>taskId(t)===task):tasks.length-1;
    if(i===-1||(!event&&requested&&!modes.includes(requested))){
      root.replaceChildren(text('p','This task, event or view is unavailable in this recording.'),
        action('View recording',()=>navigate?.({})));
      return;
    }
    current=i;
    if(event)return jump(tasks[i].rows.find(r=>r.e.seq===event),true);
    mode=requested||modes[0];
    draw();
  }
  restore(typeof initial==='number'?{event:initial}:initial);
  return restore;
}

// Only trusted renderer code is executable. All session data lives in an inert
// JSON block with HTML delimiters escaped. No CDN, file imports or API calls.
function sessionSite(data){
  const node=typeof module!=='undefined'&&module.exports;
  const analyse=node?require('./milestones').factory:makeMilestones;
  const factory=node?require('./replay').factory:makeSessionTrace;
  const sheet=file=>node?require('node:fs').readFileSync(require('node:path').join(__dirname,file),'utf8'):
    Array.from([...document.styleSheets].find(s=>s.href&&new URL(s.href).pathname.endsWith('/'+file)).cssRules,r=>r.cssText).join('\n');
  const css=sheet('tokens.css')+'\n'+sheet('viewer.css');
  const nonce=crypto.randomUUID().replaceAll('-','');
  const recording=JSON.stringify(data).replaceAll('<','\\u003c');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'; script-src \'nonce-'+nonce+'\'; style-src \'nonce-'+nonce+'\'">'+
    '<title>SpudCode · Session viewer</title><style nonce="'+nonce+'">'+css+
    'body{margin:0;font:1rem/1.5 system-ui,sans-serif}header{background:var(--navy);color:var(--surface);padding:1rem;border-bottom:5px solid var(--accent)}header h1{font-size:1rem;margin:0}header div{max-width:74rem;margin:auto}main{padding:0 1rem}'+
    '</style></head><body><header><div><h1>🥔 SpudCode · Offline session viewer</h1>Private copy including raw events, code and prompts. Review before sharing.</div></header>'+
    '<main><div id="viewer" class="sessionViewer"></div><noscript>Enable JavaScript to use the viewer or open the static HTML report.</noscript></main>'+
    '<script type="application/json" id="recording">'+recording+'</script>'+
    '<script nonce="'+nonce+'">"use strict";\n'+analyse.toString()+'\nconst milestones=makeMilestones();\n'+factory.toString()+'\n'+detailSelector.toString()+'\n'+sortControl.toString()+'\n'+makeTableSort.toString()+'\n'+renderViewer.toString()+
    '\nrenderViewer(document.getElementById("viewer"),JSON.parse(document.getElementById("recording").textContent),makeSessionTrace());</script></body></html>';
}
if(typeof module!=='undefined')module.exports={sessionSite};
