'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {managed}=require('../src/spud/project-git');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'project-git-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const project={name:'Example',files:{'src/main.js':'const x=1','test.txt':'abc'}};
  return {dir,project,repo:managed(dir,project)};
}
test('managed Git status uses only selected paths',async t=>{
  const {repo}=fixture(t);
  const r=await repo.preview(['src/main.js']);
  assert.equal(r.parent,'');assert.match(r.diff,/Added src\/main.js/);assert.doesNotMatch(r.diff,/abc/);
  await assert.rejects(repo.preview(['../oops']));
});
