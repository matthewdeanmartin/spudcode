'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validate,pack,unpack}=require('../src/spud/bench-pack');
const b={format:'spud-bench',version:1,name:'Double',target:'web',id:'double',revision:1,spec:{prompt:'Double n',examples:[[0,0],[2,4]]}};
test('public function packs round-trip and reject unknown fields, paths and conflicting examples',()=>{
  assert.deepEqual(unpack(pack(b)),b);
  for(const invalid of [{version:2},{id:'../'},{setup:'x'},{private:[]},{spec:{...b.spec,hidden:[]}},
    {spec:{...b.spec,examples:[[{x:1},1],[{x:1},2]]}}])assert.throws(()=>validate({...b,...invalid}));
  for(const entry of [{'../other':Buffer.from('')},{'bench.json':Buffer.alloc(65537)}]){
    const data=Buffer.from(require('fflate').zipSync(entry)).toString('base64');
    assert.throws(()=>unpack(data),/Only bench/);
  }
});

test('website actions require an assertion and TOML drops private code',()=>{
  const site={...b,target:'site',spec:{prompt:'A counter',examples:['add','!result=1']}};
  assert.deepEqual(unpack(pack(site)),site);
  assert.throws(()=>validate({...site,spec:{...site.spec,examples:['add']}}),/expected value/);
  const bench=require('node:fs').readFileSync(require.resolve('../bench/examples/double.toml'),'utf8');
  const load=text=>require('../src/spud/bench-pack').handle({action:'toml',bench:text});
  assert.deepEqual(load(bench).spec.examples,[[0,0],[3,6]]);
  assert.throws(()=>load(bench.replace('assert double(0)','print(1)')),/equality/);
});

test('published versions are immutable and stale writers cannot overwrite',t=>{
  const fs=require('node:fs'),root=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'spud-publish-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const run=input=>require('../src/spud/bench-pack').handle(input,root);
  const save=bench=>run({action:'publish',bench});
  assert.equal(save(b).revision,1);
  assert.equal(save(b).revision,1);
  assert.equal(save({...b,name:'Updated'}).revision,2);
  assert.throws(()=>save({...b,name:'Stale'}),/newer/);
  assert.deepEqual(run({action:'read',id:b.id,revision:1}),b);
});
