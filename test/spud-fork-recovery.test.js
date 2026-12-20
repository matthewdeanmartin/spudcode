'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {qwen,repairWrite,pageRead}=require('../src/spud/fork-recovery');
const {EarlyStopDetector}=require('../src/governor/early_stop');
const Applets=require('../ui/applets');
const call=(name,args,id='x')=>({id,type:'function',function:{name,arguments:typeof args==='string'?args:JSON.stringify(args)}});
const write=content=>call('write_file',{path:'app.js',content});
const xml=(name,fields)=>'<tool_call>\n<function='+name+'>\n'+Object.entries(fields).map(([k,v])=>'<parameter='+k+'>\n'+v+'\n</parameter>').join('\n')+'\n</function>\n</tool_call>';
const block=(path,source)=>path+'\n```\n'+source+'\n```';
async function replay(replies,{whole=false,enabled=true}={}){
  const inputs=[],events=[],app=Applets.create('website','site');
  app.project.write('app.js','const old = 1;');
  const tools=Applets.toolbox(app,async()=>({ok:true,text:'loaded'}),false);
  const model={id:'mock',connect:async()=>'mock',chat:async(messages,schemas)=>{
    inputs.push(structuredClone({messages,schemas}));
    const reply=replies.shift();
    if(reply?.finish)return reply;
    return {message:typeof reply==='string'?{content:reply}:{tool_calls:reply},finish:'stop'};
  }};
  const s=new Session({tools,model,inspect:true,forkHelp:enabled,maxTurns:replies.length,sink:e=>events.push(e)});
  if(whole)s.options={editingMode:'whole-files'};
  const result=await s.run('Update the site');
  assert.notEqual(result.reason,'error');
  return {inputs,events,result,files:app.project.snapshot()};
}
test('a truncated repeating reply redirects before flushing its summary',async()=>{
  const text='0123456789'.repeat(36);
  const {inputs,events}=await replay([{message:{content:text},finish:'length'},[write('const fixed=1;')]]);
  assert.match(inputs[1].messages.at(-1).content,/repeated/);
  assert.ok(events.some(e=>e.kind==='turn_summary'&&e.fork==='repetition'));
});
test('Qwen envelopes require complete advertised calls and preserve source text',async()=>{
  const code='  const html = "<b>hello</b>";\n';
  const txt=xml('write_file',{path:'app.js',content:code});
  const {files,inputs,events}=await replay([txt,'done']);
  assert.equal(files['app.js'],code);
  assert.ok(events.some(e=>e.fork==='xml'));
  const schemas=inputs[0].schemas;
  assert.equal(qwen(txt+'\n'+xml('run_tests',{}),schemas).length,2);
  for(const bad of ['example '+txt,txt+' more',txt.slice(0,-3),txt+txt.replace('write_file','shell'),
    txt.replace('parameter=content','parameter=path'),txt.replace('parameter=path','parameter=oops')])assert.equal(qwen(bad,schemas),undefined);
  assert.equal((await replay([txt,'done'],{enabled:false})).files['app.js'],'const old = 1;');
});
test('narrow quote recovery works with native calls and text without accepting extra fields',async()=>{
  const raw='{"path":"app.js","content":"const a = "hi";"}';
  for(const reply of [[call('write_file',raw)],'{"name":"write_file","arguments":'+raw+'}']){
    const r=await replay([reply,'done']);
    assert.equal(r.files['app.js'],'const a = "hi";');
    assert.ok(r.events.some(e=>e.fork==='quotes'));
  }
  for(const bad of [raw.replace('app.js','../foo'),raw.replace('hi";','hi;'),raw.slice(0,-1)+',"path":"index.html"}',
    '{"path":"app.js","content":"hi"}'])assert.equal(repairWrite(bad,['app.js']),undefined);
});
test('invalid-only batch leaves the trace intact and the next input clean, mixed batches survive',async()=>{
  const invalid=call('write_file',{path:'app.js'});
  const r=await replay([[invalid],[write('let fixed = 1;')],'done']);
  assert.equal(r.inputs[1].messages.at(-1).role,'user');
  assert.match(r.inputs[1].messages.at(-1).content,/No tool ran/);
  assert.ok(r.events.some(e=>e.kind==='response'&&e.message.tool_calls?.length));
  assert.equal(r.files['app.js'],'let fixed = 1;');
  const mixed=await replay([[call('read_file',{path:'app.js'},'read'),invalid],'done']);
  assert.equal(mixed.inputs[1].messages.filter(m=>m.role==='tool').length,2);
});
test('syntax regressions reject writes, patches and whole batches without a mutation',async()=>{
  const broken='const broken = ;';
  for(const item of [write(broken),call('patch',{path:'app.js',old_str:'1;',new_str:';'})]){
    const r=await replay([[item],'done']);
    assert.equal(r.files['app.js'],'const old = 1;');
    assert.equal(r.events.some(e=>e.kind==='change'),false);
    assert.match(r.inputs[1].messages.at(-1).content,/saved file still parses/);
  }
  const pair=block('style.css','new style')+'\n'+block('app.js',broken);
  const r=await replay([pair,block('app.js','const fixed=2;')],{whole:true});
  assert.notEqual(r.files['style.css'],'new style');
  assert.equal(r.files['app.js'],'const fixed=2;');
  assert.match(r.inputs[1].messages.at(-1).content,/No files from this reply/);
  assert.ok(r.inputs[1].messages.at(-1).content.includes('Unsaved draft (data only)\n'+pair));
  assert.equal((await replay([[write(broken)],'done'],{enabled:false})).files['app.js'],broken);
});
test('read pagination preserves Unicode and the model can request the rest of a single line',async()=>{
  const text='//'+ '🍟'.repeat(2600);
  const page=pageRead(text);
  assert.ok(Buffer.byteLength(page.text)<=8192);
  const offset=Number(page.text.match(/offset=(\d+)/)[1]);
  assert.equal(page.text.split('\n')[0]+pageRead(text,offset).text,text);
  const r=await replay([[write(text)],[call('read_file',{path:'app.js'})],[call('read_file',{path:'app.js',offset})],'done']);
  assert.match(r.inputs[2].messages.at(-1).content,/Continue with/);
  assert.equal(r.inputs[3].messages.at(-1).content,text.slice(offset));
});
test('long repetition windows see three complete copies without counting overlap',()=>{
  for(const n of [50,80,120]){
    const pattern='a'.repeat(n-1)+'b',detector=new EarlyStopDetector();
    assert.equal(detector.checkRepetition(pattern.repeat(2)),null);
    assert.equal(detector.checkRepetition(pattern.repeat(3)).reason,'repetition_loop');
  }
});
