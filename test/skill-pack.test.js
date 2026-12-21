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
