'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path');
const {suites,localOnly,affected,plan}=require('../scripts/check.cjs');
const root=path.join(__dirname,'..');

test('a file without a rule runs every suite',()=>{
  for(const file of ['src/spud/session.js','ui/applets.js','package-lock.json','brand-new/file.js'])
    assert.deepEqual(affected(file),Object.keys(suites),file);
  assert.deepEqual(affected('docs/install.md'),['unit','handbook']);
  assert.deepEqual(affected('test/reader-browser.cjs'),['unit','reader']);
  assert.equal(affected('ui/app.js').includes('data'),false);
  assert.ok(affected('ui/gallery.js').includes('gallery'));
});
test('unchanged suites and suites that passed on the same files are skipped',()=>{
  const prints=Object.fromEntries(Object.keys(suites).map(s=>[s,'now']));
  const run=(changed,cache={})=>plan({mode:'changed',changed,prints,cache}).filter(j=>j.run).map(j=>j.suite);
  assert.deepEqual(run([]),[]);
  assert.deepEqual(run(['ui/reader-app.js']),['unit','design','reader']);
  assert.deepEqual(run(['ui/reader-app.js'],{design:'now',reader:'before'}),['unit','reader']);
  assert.deepEqual(plan({mode:'full',changed:[],prints,cache:prints}).every(j=>j.run),true);
});
test('every suite file exists and GitHub Actions runs every suite',()=>{
  const workflow=fs.readFileSync(path.join(root,'.github/workflows/checks.yml'),'utf8');
  const listed=[...workflow.matchAll(/^\s*- suites: (.+)$/gm)].flatMap(m=>m[1].trim().split(','));
  assert.deepEqual(listed.sort(),Object.keys(suites).filter(s=>!localOnly.includes(s)).sort());
  for(const [bin,file] of Object.values(suites).flat())
    if(bin==='node'&&!file.startsWith('-'))assert.ok(fs.existsSync(path.join(root,file)),file);
});
