'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Project}=require('../src/spud/project');
const {toolbox}=require('../src/spud/tools');
const {options}=require('../scripts/web.cjs');
test('host filesystem stays outside the project',async()=>{
  const p=new Project();
  for(const path of ['../x.py','C:\\tmp.py','/etc/passwd','a/b.py','a:stream.py','nul.py','.env','CON.txt','app.py\n'])
    assert.throws(()=>p.write(path,'bad'));
  assert.ok(p.write('hello.py','ok'));
  assert.throws(()=>p.write('Hello.py','collision'));
  assert.throws(()=>p.patch('hello.py','missing','x'));
  assert.ok(p.patch('hello.py','ok','$$'));
  assert.equal(p.read('hello.py'),'$$');
  assert.equal(options([]).mode,'browser');
  const w=await toolbox({mode:'workspace'},p);
  for(const name of ['bash','run','run_tests','save'])await assert.rejects(w.execute(name,{}));
  await assert.rejects(toolbox({mode:'draft',include:['hello.py']}));
  await assert.rejects(toolbox({mode:'workspace',stack:'lua'}));
});
test('all six starter pairs can be opened without a host runtime',async()=>{
  for(const stack of Object.keys(require('../src/spud/legacy-starters'))){
    const t=await toolbox({mode:'workspace',starter:true,stack});
    assert.equal(t.project.names.length,2);
  }
});
