'use strict';
// Shared by the private session view, Markdown export and offline report command.
// Pair by event order within a task. Model call IDs and local ordinals can repeat.
function makeSessionTrace(){
  const editTools=['write_file','patch','apply_diff','apply_draft'];
  const ms=n=>!Number.isFinite(n)?'—':n<1000?n+' ms':n<60000?(n/1000).toFixed(1)+' s':Math.floor(n/60000)+'m '+Math.floor(n%60000/1000)+'s';
  function outcome(e){
    if(e.assertion)return 'Expectation '+e.assertion.state;
    if(e.steps&&e.ok)return 'Executed '+e.steps.length+' steps';
    if(e.stability)return 'Stability '+e.stability.state;
    if(e.sample?.submitted!==undefined)return (e.sample.submitted?'Submitted':'Trial')+' · '+(e.ok?'Both samples matched':'Sample failed');
    if(e.sample)return e.ok?'Sample matched':'Sample failed';
    if(e.ok&&e.execution&&!e.gate&&!e.routed&&e.name!=='run_tests'&&!e.sample)return 'Executed';
    if(e.issue==='interrupted')return 'Interrupted';
    if(e.issue==='blocked'||e.issue==='Workflow blocked edit')return 'Held by workflow';
    if(!e.ok){
      if(e.issue==='layout'||/Use a template directory/.test(e.text))return 'Path rejected';
      if(/File absent|Unknown file/.test(e.text))return 'File missing';
      if(/no tests ran/i.test(e.text))return 'No tests collected';
      if(/No passing tests/i.test(e.text))return 'No passing tests detected';
      if(/SyntaxError/.test(e.text))return 'Syntax error';
      if(e.issue==='arguments')return 'Invalid request';
      return editTools.includes(e.name)?'Edit rejected':'Failed';
    }
    if(e.changed)return 'Saved';
    if(editTools.includes(e.name))return 'Unchanged';
    if(e.name==='memory_remember')return 'Note only';
    return 'OK';
  }
  function task(events){
    const saved=new Map();
    let proposed;
    const rows=[],start=events[0].at,failures=new Map();
    let req,response,batch,count,turn,position,change,job,verified,reason,proof,first,firstRun,firstTests,last;
    let model=0,worker=0,tokens=0,timed=0,calls=0,tools=0,failed=0,saves=0,unchanged=0,largest=0;
    let accounting;
    for(const e of events){
      if(e.kind==='turn_summary'&&accounting&&accounting.e.turn===e.turn){
        accounting.summary=e;
        continue;
      }
      const time=e.at-start;
      const row={e,time,index:rows.length};
      rows.push(row);
      if(e.kind==='input'){
        turn=e.turn;
        row.received=e.received??(Array.isArray(e.messages)?e.messages.filter(m=>m?.role==='tool').length:0);
        if(proposed)proposed.proposal=proposed.e.message.content;
        proposed=null;
      }
      if(e.kind==='answer')proposed=null;
      if(e.kind==='response'&&e.message?.content&&!e.message.tool_calls?.length)proposed=row;
      if(e.kind==='extracted')proposed=null;
      if(e.kind==='response'||e.kind==='extracted'){
        if(e.kind==='response'){
          response=e;model+=e.ms||0;calls++;
        }
        turn=e.turn;
        batch=e.calls||e.message?.tool_calls;
        position=0;count=e.batch||batch?.length;
      }
      if(e.kind==='usage'){
        accounting=row;
        turn=e.turn;
        row.ms=e.ms??response?.ms;row.count=batch?.length||response?.batch;
        if(!response){model+=e.ms||0;calls++;position=0}
        if(Number.isFinite(e.output)&&row.ms>0){tokens+=e.output;timed+=row.ms}
        response=null;
      }
      if(e.kind==='request'){
        req=e;
        position=(position||0)+1;
        row.batch=e.batch||count;
        row.position=e.position||position;
        row.turn=e.turn||turn;
        largest=Math.max(largest,row.batch||1);
      }
      if(e.kind==='transition'&&req)row.action=req.name;
      if(e.kind==='execution')job=e;
      if(e.kind==='result'){row.job=job;worker+=e.ms??(job?Math.max(0,e.at-job.at):0);job=null}
      if(['edit','restore','change'].includes(e.kind)||e.kind==='tool'&&e.changed&&!change){
        if(e.kind==='restore'||e.kind==='edit'){saved.clear();reason=undefined}
        const example=e.keepsExamples&&failures.get('run_gate examples');
        failures.clear();verified=null;proof=null;
        if(example)failures.set('run_gate examples',example);
        if(e.kind==='change'||e.kind==='tool'){first??=time;saves++}
        if(e.kind==='change')change=e;
        if(e.kind==='restore'&&e.revision!=null)verified='Restored checked revision #'+e.revision;
      }
      if(e.kind==='check'&&e.independent){
        if(e.ok)failures.delete('run_gate examples');
        else failures.set('run_gate examples',e);
      }else if(e.kind==='check'){
        if(reason)reason=undefined;
        if(e.ok){
          for(const k of failures.keys())if(!k.startsWith('assertion ')&&k!=='run_gate stability'&&k!=='run_gate examples')failures.delete(k);
          verified=e.gate==='smoke'?'Starter checks only · behavior unverified':'Public checks passed';
          if(e.gate!=='smoke')firstTests??=time;
        }else{failures.set('checks',e);verified=null}
      }
      if(e.kind==='tool'){
        tools++;
        row.req=req&&req.id===e.id?req:null;
        row.change=change;
        if(!row.req){
          const raw=batch?.[position++]?.function?.arguments;
          try{row.args=JSON.parse(raw)}catch{row.args=raw}
        }
        if(e.changed&&!change)row.snapshot=savedDiff(saved.get(e.target),e);
        if(e.changed&&typeof e.content==='string')saved.set(e.target,e.content);
        row.status=outcome(e);
        if(e.ok===false)failed++;
        if(row.status==='Unchanged')unchanged++;
        if(e.sample?.submitted!==false&&['submit','run','run_tests','run_gate','bash','powershell','python_c','node_e'].includes(e.name)){
          const key=e.name==='submit'?'submit':e.assertionId?'assertion '+e.assertionId:e.name+' '+(e.target||e.gate||'');
          if(!e.ok)failures.set(key,e);
          else{
            failures.delete(key);
            if(e.name==='run'){firstRun??=time;proof??='Run succeeded · tests unverified'}
            if(e.name==='run_tests'&&e.gate!=='smoke'){
              proof='Test command succeeded';firstTests??=time;
            }
          }
        }
        req=null;change=null;
      }
      if(e.kind==='stop'){
        reason=e.reason;
        if(e.verification&&!verified)verified=e.verification;
      }
      if(e.kind==='change'||e.kind==='tool'&&e.changed)last=time;
    }
    // Token accounting is not a message. Explain the next recorded action even
    // in older logs where the provider response itself wasn't retained.
    let usage;
    for(const row of rows){
      const e=row.e;
      if(e.kind==='usage'){
        usage=row;
        const prior=rows[row.index-1]?.e;
        usage.next=prior?.kind==='response'?'See the preceding model reply.':'No reply text or tool action retained for this call.';
      }else if(usage){
        if(['input','response','stop'].includes(e.kind)){usage=null;continue}
        if(empty(e))usage.next='Empty response. No usable text or tool call reached the harness.';
        else if(e.kind==='request'||e.kind==='tool')usage.next=e.name+(e.target?' · '+e.target:'');
        else if(e.kind==='answer')usage.next='The model gave a final answer.';
        else continue;
        usage=null;
      }
    }
    const bad=failures.size>0||(!verified&&['failed_check','missing'].includes(reason));
    const verdict=bad?'Failed · unresolved checks':verified||proof||'Unverified';
    const granite=rows.findLast(r=>r.e.granite)?.e.granite;
    return {rows,granite,reason,verdict,bad,model,worker,calls,tokens,timed,tools,failed,saves,unchanged,largest,
      first,firstRun,firstTests,last,elapsed:events.at(-1).at-start,failures:[...failures.values()]};
  }
  function analyse(events){
    const tasks=[];
    let group=[];
    for(const e of events){
      if(e.kind==='task'&&group.length){tasks.push(task(group));group=[]}
      group.push(e);
    }
    if(group.length)tasks.push(task(group));
    return tasks;
  }
  function projection(g){
    if(!g)return '';
    if(!Number.isFinite(g.ms)||!Number.isFinite(g.rate))return 'Granite estimate unavailable · missing usage';
    return 'Granite estimate '+ms(g.ms)+' end to end · '+g.tokens+' output tokens at '+g.rate.toFixed(2)+' tokens/s + '+ms(g.otherMs)+' outside model calls';
  }
  function stats(t){
    const fields=[ms(t.elapsed)+' elapsed',t.model?ms(t.model)+' waiting for model':'Model timing unavailable',t.calls+' model calls'];
    if(t.timed)fields.push(t.tokens+' output tokens',(1000*t.tokens/t.timed).toFixed(1)+' tokens/s effective');
    if(t.worker)fields.push(ms(t.worker)+' in workers');
    fields.push(t.tools+' tool calls',t.failed+' failed',t.saves+' saves',t.unchanged+' unchanged');
    const batches=t.rows.map(r=>r.summary).filter(s=>s?.requested!=null);
    if(batches.length){
      const total=k=>batches.reduce((n,s)=>n+(s[k]||0),0);
      fields.push(total('requested')+' requested',total('dispatched')+' dispatched',total('reused')+' reused',
        total('rejected')+' rejected',total('skipped')+' skipped before execution');
    }
    const skipped=t.rows.filter(r=>r.e.kind==='skipped').length;
    if(skipped&&!batches.length)fields.push(skipped+' skipped before execution');
    if(t.largest>1)fields.push('Largest batch '+t.largest);
    if(t.tools)fields.push('First save '+ms(t.first),'First successful run '+ms(t.firstRun),'First successful test command '+ms(t.firstTests));
    if(t.last!=null)fields.push(ms(t.elapsed-t.last)+' since last save');
    if(t.granite)fields.push(projection(t.granite));
    return fields;
  }
  const parameterless=new Set(['list_files','memory_load','run_tests']);
  function callArgs(e,args){
    if(args===undefined)return '';
    const emptyObject=args!==null&&typeof args==='object'&&!Array.isArray(args)&&!Object.keys(args).length;
    if(parameterless.has(e.name)&&(emptyObject||typeof args==='string'&&/^\s*{\s*}\s*$/.test(args)))return '';
    return emptyObject?'Received an empty object ({}) for a tool that expects arguments.':argsText(args);
  }
  function coverage(tasks){
    let count=0,publicReplay=false;
    for(const t of tasks)for(const {e,req,args} of t.rows){
      if(parameterless.has(e.name))continue;
      if((e.kind==='request'||e.kind==='skipped')&&e.args===undefined||
        e.kind==='tool'&&!req&&args===undefined){
        count++;
        if(e.publicReplay)publicReplay=true;
      }
    }
    if(!count)return '';
    if(publicReplay)return 'The public replay omits tool arguments and source code.';
    return 'The recording lacks argument values for '+count+' tool '+(count===1?'call':'calls')+
      '. This is a gap in the log. Invalid calls are marked separately.';
  }
  function empty(e){
    return e.kind==='warning'&&(e.code==='empty_response'||/^Intercepted empty_response\b/.test(e.text));
  }
  function argsText(args){
    if(args===undefined)return '';
    if(!args||typeof args!=='object'||Array.isArray(args))return 'Raw arguments · '+String(args);
    return Object.entries(args).map(([key,value])=>{
      const text=typeof value==='string'?value:JSON.stringify(value);
      return key+(text.includes('\n')?'\n':' = ')+(text||'""');
    }).join('\n')||'No arguments';
  }
  function savedDiff(old,e){
    if(typeof e.content!=='string')return '';
    const title=e.target||'File';
    if(old==null)return 'Saved snapshot · '+title+' · earlier contents unknown\n'+e.content;
    const a=old.split('\n'),b=e.content.split('\n');
    let i=0;
    while(i<a.length&&a[i]===b[i])i++;
    while(a.length>i&&b.length>i&&a.at(-1)===b.at(-1)){a.pop();b.pop()}
    return ['Changed '+title+' @ '+(i+1),...a.slice(i).map(x=>'- '+x),...b.slice(i).map(x=>'+ '+x)].join('\n');
  }
  const stepGuide={
    scope:'The harness identifies the project files and checks for this task.',
    work:'The harness can process the next tool call or model reply.',
    inspect:'A tool finished without changing project files. Reads, notes and rejected edits can all land here. Check the tool result for success or failure.',
    edit:'A tool changed project files. Earlier test results may be stale.',
    probe:'The harness ran a command or test, or is checking the implementation after repeated test edits. Check the result before assuming success.',
    verify:'The harness checks the current files against the project requirements.',
    recover:'A check failed. The harness selects feedback and decides whether another attempt is available.',
    layout:'Check required paths and filenames before trying to run the project.',
    syntax:'Fix parsing or syntax errors before running the tests again.',
    tests:'Review the failing test and compare its expectation with the program output.',
    handoff:'The session is switching to its configured fallback model.',
    deliver:'The harness is ending this task. Check the verification result to see whether it passed.',
    red:'Test first. Write an assertion that fails because the behavior is missing. A broken import or test setup does not qualify.',
    setup:'Fix the test setup so the assertion can run.',
    green:'A failing assertion was confirmed. Implement the behavior and rerun the checks.',
    refactor:'The checks passed. Clean up and recheck the code, add another failing test or finish.'
  };
  function stepHelp(e){
    if(e.kind!=='transition'&&e.kind!=='stage')return '';
    const key=e.to||e.stage;
    const help=Object.hasOwn(stepGuide,key)?stepGuide[key]:'The harness recorded a workflow step without a known description.';
    return help+' The + time is elapsed since task start. A workflow marker itself does not call the model.';
  }
  let dismissTip,tipId=0;
  function stepTip(e){
    return infoTip('About '+(e.to||e.stage||'workflow')+' step',stepHelp(e));
  }
  function infoTip(label,text){
    const wrap=document.createElement('span'),button=document.createElement('button'),tip=document.createElement('span');
    wrap.className='stepHelp';
    button.type='button';button.textContent='i';
    button.setAttribute('aria-label',label);
    tip.id='step-'+(++tipId);tip.hidden=true;
    tip.setAttribute('role','tooltip');tip.textContent=text;
    button.setAttribute('aria-describedby',tip.id);
    wrap.append(button,tip);
    function hide(){
      if(dismissTip===hide)dismissTip=undefined;
      tip.hidden=true;
      document.removeEventListener('keydown',escape);
    }
    function escape(event){if(event.key==='Escape'){event.preventDefault();hide()}}
    function show(){
      dismissTip?.();dismissTip=hide;
      tip.hidden=false;
      tip.style.left='0px';tip.style.top='100%';
      const box=tip.getBoundingClientRect();
      tip.style.left=Math.min(0,innerWidth-box.right-12)+'px';
      if(box.bottom>innerHeight-12&&box.top>box.height+36)tip.style.top=-box.height+'px';
      document.addEventListener('keydown',escape);
    }
    wrap.dismiss=hide;
    wrap.onpointerenter=show;
    wrap.onpointerleave=()=>{if(!button.matches(':focus-visible'))hide()};
    button.onfocus=show;button.onblur=hide;
    button.onclick=()=>{button.focus({preventScroll:true});show()};
    return wrap;
  }
  function describe(row){
    const {e}=row;
    const blocks=[];
    let title=e.kind,bad=e.ok===false||e.kind==='error'||e.stage==='recover'||e.failed;
    const add=(label,text)=>{if(text!=null&&text!=='')blocks.push({label,text:String(text)})};
    switch(e.kind){
      case 'task':title='You';break;
      case 'attempt':title='Ralph loop';break;
      case 'grade':
        title='Graded this save · '+e.score+'/'+e.total;
        add('Still failing',e.failed?.join(', '));
        add('Note','Only you see this. The model did not.');
        break;
      case 'model':
        title='Model';add('Selected',e.id);
        if(e.schemaBytes)add('Initial tool schemas',e.schemaBytes+' bytes');
        if(e.readLimit)add('Distinct reads per reply',String(e.readLimit));
        break;
      case 'answer':title='Model answer · check claims against saved files';break;
      case 'input':{
        title='To model · call '+e.turn+(row.received?' · '+row.received+' tool result'+(row.received===1?'':'s'):'');
        for(const m of Array.isArray(e.messages)?e.messages:[]){
          if(m?.role==='system'||m?.role==='user')add(m.role==='system'?'Harness instructions':'Task or feedback',m.content);
        }
        break;
      }
      case 'response':{
        const message=e.message||{};
        const calls=Array.isArray(message.tool_calls)?message.tool_calls:[];
        title='Model reply '+e.turn+(e.failed?' failed':row.proposal?' · proposed answer withheld by harness':'');
        if(e.finish)title+=' · '+e.finish;
        add('Model text',row.proposal||message.content?.trim?.());
        add('Refusal',message.refusal);
        add('Requested tools',calls.map(c=>c?.function?.name||'Unknown tool').join(', '));
        if(!calls.length&&!blocks.length&&!e.failed)add('Reply','No visible message or tool call in the recorded response.');
        if(typeof message.reasoning==='string')add('Provider reasoning',message.reasoning);
        break;
      }
      case 'warning':
        title='Harness warning';bad=true;
        if(empty(e))add('Empty response','The harness found no usable reply or tool call. Output tokens count provider usage, even when there is no message to display.');
        else if(!e.text)add('Recording','The public replay omits the warning text.');
        break;
      case 'usage':
        title='Model call '+e.turn+' · '+(row.ms!=null?ms(row.ms)+' · ':'')+(e.input??'?')+' input tokens / '+(e.output??'?')+' output tokens';
        if(row.ms>0&&Number.isFinite(e.output))title+=' · '+(1000*e.output/row.ms).toFixed(1)+' tokens/s';
        if(row.count>1)add('Batch',row.count+' calls requested together. The model could only react to results in a later reply.');
        if(row.summary){
          const s=row.summary;
          const lines=[s.native+' native, '+s.extracted+' extracted, '+s.dispatched+' dispatched, '+s.edits+' saved changes.'];
          if(s.requested>1)lines.push(s.requested+' requested, '+s.distinct+' distinct valid requests, '+s.reused+' reused, '+s.skipped+' skipped.');
          if(s.passedAssertions||s.failedAssertions||s.inconclusiveAssertions)
            lines.push('Expectations · '+(s.passedAssertions||0)+' passed, '+(s.failedAssertions||0)+' failed, '+(s.inconclusiveAssertions||0)+' inconclusive.');
          if(s.mentioned)lines.push('Mentioned '+s.mentioned+' in text without invoking it.');
          if(s.intercepted)lines.push('Intercepted '+s.intercepted.replaceAll('_',' ')+'.');
          if(s.rejected)lines.push(s.rejected+' rejected before dispatch ('+(s.validation||'invalid')+' arguments).');
          if(typeof s.passed==='boolean')lines.push((s.gate||'Public check')+(s.passed?' passed.':' failed.'));
          if(s.retry)lines.push('The harness requested a retry.');
          if(s.rejected||s.passed===false)bad=true;
          add('What happened',lines.join(' '));
        }else if(row.next)add('What happened',row.next);
        break;
      case 'reused':
        title='Reused #'+e.prior+' · '+e.name+' · '+e.position+'/'+e.batch;break;
      case 'skipped':
        title='Skipped · '+e.name+' · '+e.position+'/'+e.batch+' in reply '+e.turn;
        add('Arguments',callArgs(e,e.args));break;
      case 'repair':title='Repaired arguments · '+e.name;break;
      case 'request':
        title='Request #'+e.id+' · '+e.name+(row.batch?' · '+row.position+'/'+row.batch+' in reply '+row.turn:'');
        add('Arguments',callArgs(e,e.args));
        if(e.original!==undefined)add('Original call',argsText(e.original));
        if(e.callId)add('Call',e.origin+' · '+e.callId);
        break;
      case 'execution':
        title='Worker · '+e.shell+(e.version?' · '+e.version:'');
        add('Job',argsText(e.input));add('Files',e.files?.join?.(', '));
        break;
      case 'result':{
        const out=e.output;
        title='Worker result · '+ms(e.ms??(row.job?e.at-row.job.at:undefined));
        if(out?.status!=null)title+=' · exit '+out.status;
        bad=!!(e.text||out?.error||out?.status);
        add('stdout',out?.stdout);add('stderr',out?.stderr);add('Worker error',out?.error);
        if(Array.isArray(out?.steps))out.steps.forEach((step,i)=>{
          const label='Step '+(i+1)+' · exit '+(step.status??'unavailable');
          add(label,[step.stdout,step.stderr,step.error,step.signal].filter(Boolean).join('\n')||'Empty output');
          if(step.error||step.signal)bad=true;
        });
        if(Array.isArray(out?.discarded))add('Discarded changes',out.discarded.map(c=>c.action+' '+c.path).join('\n'));
        break;
      }
      case 'tool':
        title='Result #'+e.id+' · '+e.name+' · '+row.status+' · '+ms(e.ms);
        if(e.exit!=null)title+=' · exit '+e.exit;
        if(e.gate)add('Gate',e.gate);
        if(e.execution)add('Streams',Object.entries(e.execution).filter(([k,v])=>k.endsWith('Bytes')&&Number.isInteger(v)).map(([k,v])=>k.slice(0,-5)+' '+v+' bytes').join(' · '));
        if(e.target)add('Target',e.target);
        if(!row.req)add('Request',callArgs(e,row.args));
        if(e.issue==='Workflow blocked edit')add('Workflow decision','Test-first mode blocked the edit before it ran. This replay omits the exact test requirement.');
        else if(e.issue==='blocked')add('Workflow decision','The harness prevented this edit. No file was changed.');
        else if(e.issue)add('Diagnostic',e.issue);
        if(e.toolMs!=null&&e.ms>e.toolMs+1)add('Timing',ms(e.toolMs)+' tool time · '+ms(e.ms-e.toolMs)+' follow-up and checks');
        add('Saved file',row.snapshot);
        break;
      case 'change':case 'restore':case 'edit':
        title=e.kind==='change'?'Saved changes · '+e.applied:e.kind==='edit'?'Manual edit':'Restore';
        if(e.before&&e.after)add('Project',e.before+' → '+e.after);
        if(Array.isArray(e.files))add('Bytes',e.files.map(f=>f.path+' · '+(f.from??'absent')+' → '+(f.to??'deleted')).join('\n'));
        add('Diff',e.diff);break;
      case 'transition':
        title='Workflow · '+e.from+' → '+e.to+(e.to==='inspect'&&row.action?' · '+row.action:'');
        break;
      case 'stage':title=e.stage?'Stage · '+e.stage:'Stage (details unavailable)';break;
      case 'check':title=(e.ok?'Passed':'Failed')+' · '+(e.gate||'checks')+' · '+(e.version||'current files');break;
      case 'stop':
        title='Turn ended · '+String(e.reason).replaceAll('_',' ');
        if(e.assertions)add('Manual expectations',e.assertions.passed+' passed · '+e.assertions.failed+' failed · '+e.assertions.inconclusive+' inconclusive · '+e.assertions.unresolved+' unresolved · '+e.assertions.stale+' stale');
        break;
      case 'extracted':title='Converted model text to tool calls';break;
    }
    add(e.kind==='tool'?(e.issue==='blocked'?'Workflow guidance':'Tool output'):'',e.text);
    return {title,bad,blocks};
  }
  function report(data,html=false){
    const lines=[],escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const heading=(n,text,bad=false,id='')=>{
      const safe=escape(text).replace(/[\r\n]+/g,' ');
      lines.push(html?'<h'+n+(id?' id="'+id+'"':'')+(bad?' class="bad"':'')+'>'+safe+'</h'+n+'>':
        '#'.repeat(n)+' '+safe.replace(/[\\[\]!*_~|#\x60]/g,'\\$&')+'\n');
    };
    function block(label,text){
      if(html)lines.push((label?'<b>'+escape(label)+'</b>':'')+'<pre>'+escape(text)+'</pre>');
      else lines.push((label?'**'+label+'**\n\n':'')+String(text).split('\n').map(s=>'    '+s).join('\n')+'\n');
    }
    if(html)lines.push('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;"><title>SpudCode session report</title><style>'+
      'body{margin:auto;max-width:62rem;padding:1.4rem;font:17px/1.55 system-ui;color:#1b1b1b;overflow-wrap:anywhere;border-top:8px solid #005ea2}h1,h2{font-family:Georgia,serif;color:#162e51}h3{background:#e7f6f8;border-left:5px solid #008480;padding:.6rem 1rem;margin-top:2rem}pre{white-space:pre-wrap;tab-size:4;background:#f0f0f0;padding:1rem;font:15px/1.55 monospace;margin:.25rem 0 1rem}b{font-size:.88rem}a{color:#005ea2}.bad{background:#f4e3db;color:#8b0a03;border-left:6px solid #b50909;padding:.6rem}nav{position:sticky;top:0;background:white;border-bottom:1px solid #a9aeb1;padding:.7rem 0}h3{scroll-margin-top:6rem}</style><nav><strong>🥔 SpudCode</strong> · Private session report · <a href="#summary">Back to summary</a></nav>');
    heading(1,data.title||'Session',false,'summary');
    lines.push('Private report. Review code, arguments and output before sharing.\n');
    if(data.benchmark){
      heading(2,'Independent grade and submitted files');
      for(const item of data.benchmark.blocks)block(item.label,item.text);
    }
    const tasks=analyse(data.events),note=coverage(tasks);
    if(note)block('Recording detail',note);
    for(const [index,t] of tasks.entries()){
      heading(2,'Task '+(index+1)+' · '+t.verdict,t.bad);
      const facts=stats(t);
      if(html)lines.push('<ul>'+facts.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul>');
      else lines.push(facts.map(x=>'- '+x).join('\n')+'\n');
      const errors=t.rows.filter(r=>r.e.kind==='tool'&&!r.e.ok);
      if(errors.length){
        heading(3,'Failed calls');
        for(const error of errors){
          const {e,status}=error;
          const line='#'+e.id+' · '+e.name+' · '+status+' · '+(e.target||'');
          if(html)lines.push('<div><a href="#event-'+index+'-'+error.index+'">'+escape(line)+'</a></div>');
          else block('',line);
        }
      }
      heading(3,'Timeline');
      for(const [i,row] of t.rows.entries()){
        const desc=describe(row);
        if(!desc)continue;
        heading(3,'+'+ms(row.time)+' · '+desc.title,desc.bad,'event-'+index+'-'+i);
        for(const b of desc.blocks)block(b.label,b.text);
      }
    }
    return lines.join('\n')+'\n';
  }
  return {analyse,stats,ms,outcome,describe,report,argsText,callArgs,coverage,projection,stepHelp,stepTip,infoTip};
}
const sessionTrace=makeSessionTrace();
if(typeof module!=='undefined')module.exports={...sessionTrace,factory:makeSessionTrace};

const elapsed=(r,e)=>Math.round((r.status==='recorded'?e.at:e.at-(r.events[0]?.at||r.started))/1000);
function eventName(e){
  return [e.kind==='tool'?e.ok?e.changed?'Edited':'OK':'Failed':e.kind,e.stage,e.name,e.target,e.issue,e.kind==='usage'?'Turn '+e.turn+' · '+(e.output??'?')+' tokens':''].filter(Boolean).join(' · ');
}
function replayCaption(r,e){
  if(e.kind==='stop')return 'Finished · '+scoreText(r)+' checks passed';
  if(e.kind==='stage')return ({work:'Start building the app',verify:'Check the result',recover:'Work through a failure',deliver:'Prepare the final answer'})[e.stage]||eventName(e);
  if(e.kind==='usage')return 'Turn '+e.turn+' · generated '+e.output+' tokens';
  if(e.kind==='tool'){
    const action={write_file:'Write',read_file:'Read',patch:'Patch',run_tests:'Run tests',run:'Run',list_files:'List files',bash:'Run Bash command'}[e.name];
    return [action||e.name,e.target,e.ok===false?'· failed':e.name==='run_tests'?'· passed':''].filter(Boolean).join(' ');
  }
  return eventName(e);
}
function metrics(r){
  const tools=r.events.filter(e=>e.kind==='tool');
  const tokens=r.events.reduce((n,e)=>n+(e.kind==='usage'&&Number.isFinite(e.output)?e.output:0),0);
  const edits=tools.filter(e=>e.changed);
  return [scoreText(r),tools.length,tools.filter(e=>!e.ok).length,tools.filter(e=>!e.ok&&e.name==='patch').length,edits.length,
    r.events.filter(e=>e.stage==='recover'||e.kind==='recommendation').length,
    edits.length?elapsed(r,edits.at(-1))+'s':'—',tokens||'—',r.elapsedMs&&tokens?(1000*tokens/r.elapsedMs).toFixed(1):'—'];
}
if(typeof window!=='undefined')window.replay={props:['run','peer','featured','paused'],setup(props){
  const cursor=ref(props.featured?0:-1),playing=ref(false);
  let timer;
  function jump(i){cursor.value=i;clearInterval(timer);playing.value=false}
  if(props.featured)Vue.watch(()=>props.paused,value=>{if(value)jump(cursor.value)});
  function play(){
    if(playing.value)return jump(cursor.value);
    if(cursor.value<0||cursor.value>=props.run.events.length-1)cursor.value=0;
    playing.value=true;
    timer=setInterval(()=>{if(cursor.value+1>=props.run.events.length)jump(cursor.value);else cursor.value++},props.featured?Math.min(displayDelay.value,800):displayDelay.value);
  }
  onUnmounted(()=>clearInterval(timer));
  return ()=>{
    const r=props.run,all=r.events,len=all.length,i=cursor.value<0?len-1:Math.min(cursor.value,len-1),e=all[i];
    const before=all.slice(0,i+1),last=before.filter(x=>x.changed).at(-1);
    const rows=sessionTrace.analyse(r.events).flatMap(t=>t.rows);
    const row=rows[i];
    const frame=row&&['usage','warning','response','request','tool'].includes(e.kind)?
      sessionTrace.describe(r.status==='recorded'?{...row,e:{...e,publicReplay:true}}:row):null;
    const a=metrics(r),b=props.peer?metrics(props.peer):null;
    if(props.featured)return h('div',{class:'featuredPlayer'},[
      h('div',{class:'playbar'},[
        button(playing.value?'Pause':i===len-1?'Replay':'Play',play),
        button('Previous',()=>jump(i-1),i<=0,'usa-button--outline'),
        button('Next',()=>jump(i+1),i+1>=len,'usa-button--outline')
      ]),
      formControl('input',{type:'range',min:0,max:len-1,value:i,'aria-label':'Recorded event',onInput:event=>jump(Number(event.target.value))}),
      h('p','Event '+(i+1)+' of '+len+' · '+elapsed(r,e)+'s elapsed'),
      h('ol',{start:Math.max(1,i-3)},before.slice(-5).map((x,j,items)=>h('li',{
        'aria-current':j===items.length-1?'step':null,class:x.ok===false?'bad':''
      },replayCaption(r,x))))
    ]);
    return h('div',[
      r.status==='recorded'?h('p',{class:'storageNote'},r.recording?'Compact playback. Open Session Viewer above for the private recording.':'Real OpenRouter run · '+(r.tag||(r.mode==='baseline'?'spud-s7':'spud-s9'))+'. Tool names and timing retained. Source, prompts and raw output omitted.'):null,
      h('section',[h('h3','Run statistics'),
        b?h('p','Compared with '+props.peer.model+' · '+props.peer.mode):null,
        reportTable('', ['Metric','Selected',...(b?['Other']:[])],
          ['Score','Tool calls','Failed tools','Rejected patches','Edits','Recovery events','Last edit','Output tokens','Output tokens/s incl. tools'].map((t,j)=>[t,a[j],...(b?[b[j]]:[])]))
      ]),
      r.restored?h('p','The harness restored an earlier checked revision. The last edit may differ from the graded files.'):null,
      r.tag&&!r.testChanged?h('p',{class:'progress'},'The starter test file was unchanged.'):null,
      r.htmlChanged===false?h('p','The starter HTML was unchanged. Browser behavior was not graded.'):null,
      r.tests||r.details?.tests?h('p','Submitted tests · '+(r.tests||r.details.tests)):null,
      typeof (r.caughtBroken??r.details?.caughtBroken)==='boolean'?h('p',
        (r.caughtBroken??r.details?.caughtBroken)?'Tests caught the deliberately broken store.':'Tests still passed with a deliberately broken store.'):null,
      !len?h('p','Waiting for events…'):h('div',[
        h('div',{class:'playbar'},[
          button(playing.value?'Pause':'Play',play),button('Previous',()=>jump(i-1),i<=0,'usa-button--outline'),
          button('Next',()=>jump(i+1),i+1>=len,'usa-button--outline'),
          button('Latest',()=>jump(-1),false,'usa-button--unstyled')
        ]),
        formControl('input',{type:'range',min:0,max:len-1,value:i,'aria-label':'Event',onInput:event=>jump(Number(event.target.value))}),
        h('div',{class:'frame'},[
          h('b','Event '+(i+1)+' of '+len+' · '+elapsed(r,e)+'s'),
          h('p',[eventName(e),sessionTrace.stepHelp(e)?h('span',{key:i,onVnodeMounted:v=>v.el.append(sessionTrace.stepTip(e))}):null]),h('p',last?(elapsed(r,e)-elapsed(r,last))+'s since last edit':'No edits yet'),
          frame?[h('strong',frame.title),...frame.blocks.map(b=>h('div',[h('b',b.label),h('pre',b.text)]))]:e.text?h('pre',e.text):null,
          last?.content!=null?disclosure('Last edited file · '+last.target,[h('pre',last.content)],{level:3}):null
        ]),
        h('div',{class:'timeline'},all.map((x,j)=>h('button',{
          type:'button',class:[x.ok===false?'bad':x.changed?'good':'',i===j?'selected':''],
          onClick:()=>jump(j),'aria-current':i===j?'step':null,
          onVnodeUpdated:v=>{if(i===j&&playing.value)v.el.parentElement.scrollTop=v.el.offsetTop-64}
        },elapsed(r,x)+'s   '+eventName(x))))
      ]),
      r.files?disclosure('Final files',Object.entries(r.files).map(([name,src])=>h('section',[h('strong',name),h('pre',src)])),{level:3}):null
    ]);
  };
}};
