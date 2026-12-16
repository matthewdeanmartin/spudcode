'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');

async function fixture(batch,configure=()=>{}){
  const tools=await toolbox({mode:'workspace'}),events=[];
  configure(tools);
  const replies=[{tool_calls:batch.map(([name,args],i)=>({id:'call-'+i,function:{name,arguments:typeof args==='string'?args:JSON.stringify(args)}}))},{content:'Done'},{content:'Done'}];
  const model={connect:async()=>'fixture',chat:async()=>({message:replies.shift()})};
  const session=new Session({temporary:true,inspect:true,model,tools,sink:e=>events.push(e)});
  await session.run('test');
  return {session,events};
}
test('batch order survives malformed arguments, invalid layout and a worker call',async()=>{
  const {events}=await fixture([['list_files','{oops'],['patch',{path:'__tests__/a.py',old_str:'a',new_str:'b'}],['list_files',{}]],t=>{
    t.worker={execute:async()=>({status:0})};
    t.execute=((run)=>(name,args,signal)=>name==='list_files'?t.worker.execute({command:'true'},signal).then(()=>({ok:true,text:'ok'})):run(name,args,signal))(t.execute);
  });
  const tools=events.filter(e=>e.kind==='tool');
  assert.deepEqual(tools.map(e=>e.issue),['arguments','layout',undefined]);
  assert.equal(events.find(e=>e.kind==='request').args,'{oops');
  assert.match(tools[1].text,/Flat project/);
  assert.equal(events.some(e=>e.kind==='recommendation'),false);
  for(const e of events.filter(e=>['execution','result'].includes(e.kind))){
    assert.deepEqual([e.turn,e.position,e.batch,e.callId],[1,3,3,'call-2']);
  }
});

test('record actual saved lines, no-op, manual edit and rollback independently',async()=>{
  const path='file.py',content='x = 1';
  const {session,events}=await fixture([['write_file',{path,content}],['write_file',{path,content}],['patch',{path,old_str:'1',new_str:'2'}]]);
  const changes=events.filter(e=>e.kind==='change');
  assert.equal(changes.length,2);
  assert.equal(changes[1].before,changes[0].after);
  assert.equal(changes[1].diff,'Changed file.py @ 1\n- x = 1\n+ x = 2');
  assert.equal(events.find(e=>e.kind==='tool'&&e.id===2).text,'Unchanged');
  session.manualEdit(path,()=>session.tools.project.write(path,'x = 3'));
  session.restore();
  assert.match(events.at(-2).diff,/\+ x = 3/);
  assert.match(events.at(-1).diff,/- x = 3/);
  assert.equal(events.at(-1).after,changes.at(-1).after);
});

const trace=require('../ui/replay');
test('claims, memory and unrelated probes cannot verify broken files',()=>{
  const rows=[{kind:'task',at:10},{kind:'response',at:110,ms:100,message:{tool_calls:[{},{}]}},
    {kind:'usage',output:10,at:110},{kind:'request',id:1,at:111},
    {kind:'tool',id:1,name:'write_file',ok:true,changed:true,at:112},
    {kind:'tool',name:'run',ok:false,text:'SyntaxError',at:150},
    {kind:'tool',name:'memory_remember',ok:true,at:152},
    {kind:'tool',name:'bash',target:'pwd',ok:true,at:160},
    {kind:'answer',text:'Everything passed',at:180},{kind:'stop',reason:'answered',at:182}];
  const [t]=trace.analyse(rows);
  assert.deepEqual([t.model,t.tokens,t.largest,t.first,t.failed,t.bad],[100,10,2,102,1,true]);
  assert.equal(trace.analyse([...rows,{kind:'check',ok:true,gate:'smoke'}])[0].verdict,'Starter checks only · behavior unverified');
  assert.equal(trace.analyse([...rows,{kind:'check',ok:true},{kind:'edit'}])[0].verdict,'Unverified');
  assert.equal(trace.analyse([...rows,{kind:'task',at:200}])[1].tools,0);
});

test('readable exports preserve literal arguments and escape untrusted HTML',()=>{
  const events=[{at:0,kind:'request',name:'patch',args:{old_str:'</pre><img src=x>',new_str:'line 1\nline 2'}},
    {at:1,kind:'tool',name:'patch',ok:false,text:'Not found'}];
  const html=trace.report({events},true);
  assert.match(html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(html,/<img/);
  assert.match(html,/href="#event-0-1"/);
  const md=trace.report({events});
  assert.match(md,/old_str = <\/pre>/);
  assert.match(md,/line 1\n    line 2/);
  assert.match(md,/Not found/);
});
