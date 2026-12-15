'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
const {build}=require('../scripts/pages.cjs');
test('public artifact excludes private data and supplies working integrity attributes',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pages-check-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const out=build(dir);
  assert.equal(Object.keys(out).length,16);
  for(const [file,bytes] of Object.entries(out)){
    assert.doesNotMatch(file,/\.env|\.lock|node_modules|backend|^app.js/);
    if(/\.(css|js)$/.test(file))assert.ok(out['index.html'].includes(createHash('sha384').update(bytes).digest('base64')));
  }
  assert.doesNotMatch(out['data.js'],/sk-or-|OPENROUTER_API_KEY|node_modules|Bearer |[A-Z]:\\\\/);
  fs.writeFileSync(path.join(dir,'private.txt'),'Unexpected');
  assert.throws(()=>build(dir),/Unexpected/);
});
