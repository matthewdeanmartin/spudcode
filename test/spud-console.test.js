'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function cli(t,lines,...args){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'spud-cli-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const r=spawnSync(process.execPath,['bin/spud.js','--mode','workspace',...args],{
    input:lines.join('\n')+'\n',encoding:'utf8',timeout:10000,
    env:{...process.env,HOME:home,USERPROFILE:home}
  });
  assert.equal(r.status,0,r.stderr);
  return r;
}
test('prompted CLI edits persist across project switches and can be undone',t=>{
  const {stdout,stderr}=cli(t,['/new','bash','Soup','/edit','lib/app.sh','  :','  echo Ready',
    '/new flask','Lunch','/projects','/open','Soup','/find','  echo Ready','/diff','/undo','/show','lib/app.sh','/quit']);
  assert.equal(stderr,'');
  assert.match(stdout,/Project · Lunch/);
  assert.match(stdout,/lib\/app.sh:2.*  echo Ready/);
  assert.match(stdout,/Restored #\d+[\s\S]*  :/);
});
test('an unnamed workspace is protected when switching projects',t=>{
  const r=cli(t,['/new flask','/files','/quit'],'--template','bash');
  assert.match(r.stderr,/Save temporary work/);
  assert.match(r.stdout,/main.sh/);
});
