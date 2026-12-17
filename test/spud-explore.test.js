'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {toolbox}=require('../src/spud/tools');
const {prepare}=require('../src/spud/arguments');
test('numbered slices count blanks, CRLF and UTF-8 without changing raw source',async()=>{
  const t=await toolbox({mode:'workspace'});
  const source='π\r\n\r\nhello\r\n';
  t.project.write('a.txt',source);
  t.project.write('empty.txt','');
  const read=async a=>(await t.execute('read_file',{path:'a.txt',...a})).text;
  assert.match((await t.execute('list_files',{})).text,/a.txt · 13 bytes · 3 lines\nempty.txt · 0 bytes · 0 lines/);
  assert.equal(await read({}),'1: π\n2: \n3: hello');
  assert.equal(await read({start:2,end:6}),'2: \n3: hello');
  assert.equal(await read({raw:true}),source);
  assert.equal(await read({raw:true,start:1,end:2}),'π\r\n\r\n');
  for(const args of [{start:0},{start:3,end:2},{start:4},{raw:'yes'}])await assert.rejects(read(args));
  const spec=t.schemas.find(t=>t.function.name==='read_file').function;
  assert.deepEqual(prepare({path:'a.txt',start:'2',raw:'false'},spec,t).args,{path:'a.txt',start:2,raw:false});
  assert.throws(()=>prepare({path:'a.txt',start:'2'},spec,t,false));
});
test('literal search includes adjacent lines once and distinguishes misses',async()=>{
  const t=await toolbox({mode:'workspace'});
  t.project.write('f.py','top\nmatch\nmatch\nlast');
  const search=async a=>(await t.execute('search',{query:'match',...a})).text;
  assert.equal(await search({}),'f.py:1- top\nf.py:2: match\nf.py:3: match\nf.py:4- last');
  assert.equal(await search({context:0}),'f.py:2: match\nf.py:3: match');
  assert.equal(await search({query:'missing'}),'No matches');
  await assert.rejects(search({context:4}));
});
