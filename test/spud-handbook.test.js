'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {read,serve}=require('../src/spud/handbook');
const {fingerprint}=require('../scripts/build-handbook.cjs');
const {handbook,help}=require('../ui/routes');

test('installed handbook matches its sources, quick help and local media',()=>{
  const {files,source,media}=read();
  assert.equal(source,fingerprint(),'Rebuild with npm run docs:setup and npm run build:handbook');
  const pages=['index',...Object.values(handbook).flatMap(Object.keys)];
  for(const id of pages){
    const html=Buffer.from(files[id+'.html'],'base64').toString();
    assert.doesNotMatch(html,/<script(?![^>]* src=)|<!-- quick-help -->/);
    for(const [,asset] of html.matchAll(/(?:src|poster|href)="\/docs\/([^"#?]+)"/g)){
      if(!asset.startsWith('../'))assert.ok(Object.hasOwn(files,asset)||media.includes(asset),id+' → '+asset);
    }
  }
  for(const id of Object.keys(help)){
    const html=Buffer.from(files['help-'+id+'.html'],'base64').toString();
    assert.match(html,/class="quick-help"/);
    assert.match(html,id==='glossary'?/helpTerms/:/helpMap/);
  }
  for(const file of media)assert.ok(fs.statSync(path.resolve(__dirname,'../docs/public',file)).size,file);
});

test('standalone handbook serves only bundled assets and supports video seeking',async t=>{
  const server=require('node:http').createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const get=(file,range)=>fetch('http://127.0.0.1:'+server.address().port+'/docs/'+file,{headers:range?{range}:{}});
  for(const name of ['package.json','constructor','media/unknown.png','%2e%2e%2fpackage.json'])
    assert.equal((await get(name)).status,404);
  const response=await get('media/tip.webm','bytes=8-15');
  assert.equal(response.status,206);
  assert.equal((await response.arrayBuffer()).byteLength,8);
  assert.equal((await get('media/tip.webm','bytes=999999999-')).status,416);
});
