'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const test=require('node:test'),assert=require('node:assert/strict');
const {manifest,verify}=require('../scripts/portable.cjs');
test('portable startup checks launch files and full transfer verification detects a changed weight',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'spud-transfer-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  function write(name,value){
    const file=path.join(root,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,typeof value==='string'?value:JSON.stringify(value));
  }
  const packages={'':{dependencies:{},devDependencies:{}}};
  write('portable.json',{platform:process.platform,arch:process.arch,rev:'example'});
  write('package.json',packages['']);write('package-lock.json',{packages});
  for(const name of ['scripts/portable.cjs','scripts/web-deps.cjs','src/spud/start.js','weights/pear.gguf'])write(name,'example');
  write('SHA256SUMS.json',await manifest(root));
  await verify(root);await verify(root,false);
  write('weights/pear.gguf','changed');
  await assert.rejects(verify(root),/pear.gguf/);
  write('scripts/portable.cjs','changed');
  await assert.rejects(verify(root,false),/portable.cjs/);
  write('.env','fixture');
  await assert.rejects(manifest(root),/Private configuration/);
});
