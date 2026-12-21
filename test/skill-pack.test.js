'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {handle}=require('../src/spud/skill-pack');
const source='---\nname: test-pack\ndescription: Example\nmetadata:\n  version: "2"\n---\nDo this.';
test('portable skills preserve inert assets, scripts and selective references',()=>{
  const files={'scripts/test.js':'AA==','assets/img.png':'qqqq','references/how.md':'YWJj'};
  const skill=handle({action:'unpack',...handle({action:'pack',files,source})});
  assert.equal(skill.version,'2');
  assert.deepEqual(skill.references,{'references/how.md':'abc'});
  assert.equal(skill.files['assets/img.png'],'qqqq');
  for(const path of ['../test','x/../test','X:/bad','skill.md','foo\\bar'])assert.throws(()=>handle({files:{[path]:''},source}));
  assert.throws(()=>handle({source:'no header'}));
  assert.throws(()=>handle({source:source+'a'.repeat(65536)}));
});

test('browser skill requests fetch one guide and opt into a named reference',async()=>{
  const Applets=require('../ui/applets');
  const skill=handle({source,files:{'references/demo.md':'YWJj'}});
  const skills=require('../src/spud/skills').browserSkills({skill:skill.files});
  const tools=Applets.toolbox(Applets.create('modular','site'),null,false,false,{skills});
  const get=args=>tools.execute('use_skill',{name:'test-pack',...args});
  const r=await get({lite:true});
  assert.match(r.text,/Lite unavailable/);
  assert.doesNotMatch(r.text,/abc/);
  assert.match((await get({reference:'references/demo.md'})).text,/abc/);
  await assert.rejects(get({reference:'scripts/run.js'}));
});

test('operating instructions follow the exact menu including read-only phases',async()=>{
  const Applets=require('../ui/applets');
  const tools=Applets.toolbox(Applets.create('modular','site'),null,false,false,{skills:require('../src/spud/skills').browserSkills()});
  for(const phase of ['guided','investigate']){
    const menu=structuredClone(tools.schemas.filter(s=>phase==='guided'||['read_file','use_skill'].includes(s.function.name)));
    tools.updateOperating(menu,phase,true);
    const {text}=await tools.execute('use_skill',{name:'operating'},null,phase);
    assert.ok(text.includes(menu.map(s=>s.function.name).join(', ')));
    assert.equal(text.includes('write_file'),phase==='guided');
    assert.match(text,/compact/);
  }
});
