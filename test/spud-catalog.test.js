'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {catalog,filesFor,contractFor}=require('../src/spud/catalog');
const {Project}=require('../src/spud/project');
test('every scaffold has a matching gate and constrained path set',async()=>{
  assert.equal(catalog.length,8);
  for(const {id,entry} of catalog){
    const files=filesFor(id),contract=contractFor(id);
    const dirs=[...new Set(Object.keys(files).filter(n=>n.includes('/')).map(n=>n.split('/')[0]))];
    const project=new Project(dirs);
    project.replace(files);
    assert.deepEqual(project.snapshot(),files);
    assert.equal((await contract.check(files,null,null,'layout')).ok,true);
    delete files[entry];
    assert.equal((await contract.check(files,null)).gate,'layout');
    for(const bad of ['src/../x.py','test/.env','C:/x.js','src/CON.js','test//x.js','src/x/evil.py','lib\\a.sh','../a.sh'])
      assert.throws(()=>project.write(bad,'bad'));
  }
  assert.throws(()=>filesFor('../'));
  assert.throws(()=>new Project(['..']));
});
