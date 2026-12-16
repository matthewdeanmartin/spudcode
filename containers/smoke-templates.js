'use strict';
const assert=require('node:assert/strict');
const {catalog,filesFor,contractFor}=require('../src/spud/catalog');
const {sandbox,profile}=require('../src/spud/profiles');
async function main(){
  const selected=process.argv.slice(2);
  for(const t of catalog.filter(t=>!selected.length||selected.includes(t.id))){
    const files=filesFor(t.id),gate=contractFor(t.id);
    const {execute}=await sandbox(profile(t.stack));
    const result=await gate.check(files,execute,undefined,'health');
    console.log(t.id,result.ok?'passed':result.text);
    assert.ok(result.ok,t.id);
    const unchanged=await gate.check(files,execute);
    assert.equal(unchanged.ok,false);
    assert.equal(unchanged.gate,'scaffold');
    const broken={...files,[t.test]:t.stack==='sqlite'?'["Wrong"]':files[t.test]+'\n) invalid syntax\n'};
    assert.notEqual(broken[t.test],files[t.test]);
    const failed=await gate.check(broken,execute,undefined,'tests');
    assert.equal(failed.ok,false,t.id+' accepted broken fixture');
    assert.ok(failed.text.length>0);
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
