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

test('commit and separate push use a local bare fixture and reject stale snapshots',async t=>{
  const {dir,project,repo}=fixture(t),paths=Object.keys(project.files);
  const remote=path.join(dir,'review.git');
  require('node:child_process').execFileSync('git',['init','--bare','--quiet',remote]);
  const review=await repo.preview(paths);
  const {id}=await repo.commit({...review,message:'Initial'});
  await assert.rejects(repo.commit({...review,message:'Stale'}),/changed/);
  await assert.rejects(repo.push({id,remote:'https://user:secret@invalid.test/x'}),/credential/);
  const local=managed(dir,project,remote);
  await local.push({id});
  assert.equal((await local.preview(paths)).diff,'No changes');
  project.files['test.txt']='changed';
  const second=await local.commit({...await local.preview(paths),message:'Edit'});
  await assert.rejects(local.push({id}),/changed/);
  assert.ok(second.id!==id);
});
