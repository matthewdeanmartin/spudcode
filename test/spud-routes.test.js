'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const routes=require('../ui/routes');
test('Help chapters have stable links in the installed app and offline demo',()=>{
  for(const demo of [true,false]){
    assert.equal(routes.parse('#/help',demo).topic,'projects');
    for(const topic of Object.keys(routes.help)){
      const page=routes.parse(routes.format('help/'+topic),demo);
      assert.equal(page.page,'help');
      assert.equal(page.topic,topic);
    }
    for(const path of ['constructor','unknown','projects/files'])
      assert.equal(routes.parse('#/help/'+path,demo).page,'missing');
  }
});
test('session, project and file addresses preserve exact names and identity',()=>{
  const target={name:'Pomme de terre 日本',active:2};
  const id=routes.identity(target);
  for(const prefix of ['workspace','viewer/session']){
    assert.deepEqual(routes.parse('#/'+prefix+'/'+id).target,target);
  }
  const path=routes.filePath(target.name,'test/a #%.mjs');
  const {page,file,project}=routes.parse(routes.format(path));
  assert.deepEqual([page,file,project],['files','test/a #%.mjs',target.name]);
  assert.equal(routes.parse('#/workspace/~/a-b').target.tempId,'a-b');
});
test('malformed, unsupported and cross-context addresses have no fallback workspace',()=>{
  for(const hash of ['#/workspace/A/3/ignored','#/workspace/A/0','#/workspace/%ZZ/4',
    '#/viewer/session/abc/1e2','#/viewer/bench/x/event/-1','#/viewer/session/A/1?task=0',
    '#/projects/P/files/..','#/projects/P/files/src%2Fapp.py','#/viewer/replay/run?view=bogus',
    '#/settings/wrong','#/session','#/unknown','#/analytics/%61%2fb','#/workspace/A/9007199254740992']){
    assert.equal(routes.parse(hash).page,'missing',hash);
  }
  for(const hash of ['#/jobs','#/settings/commands','#/viewer/session/~/token'])assert.equal(routes.parse(hash,true).page,'missing');
});
test('viewer task, mode and event share one resource key',()=>{
  for(const id of ['bench/batch-22','replay/demo','session/Alpha/2']){
    const path='viewer/'+id;
    assert.equal(routes.parse(routes.format(path,{task:1,view:'raw'})).key,path);
    const hit=routes.parse('#/'+path+'/event/36');
    assert.equal(hit.event,36);
    assert.equal(hit.key,path);
  }
});
test('report filters, settings aliases and deployment defaults',()=>{
  for(const hash of ['', '#/', '#/home'])assert.equal(routes.parse(hash).page,'home');
  assert.equal(routes.parse('#/workspace').page,'workspace');
  assert.equal(routes.parse('',true).page,'home');
  assert.equal(routes.parse('#/analytics/bonsai').report,'recordings');
  assert.equal(routes.parse('#/bench/new?app=meeting-page').setup,true);
  assert.equal(routes.parse('#/bench/new',true).page,'missing');
  assert.equal(routes.parse('#/bench/batch-hello').run,'batch-hello');
  assert.equal(routes.parse('#/models').tab,'models');
  for(const key of Object.keys(routes.settings))assert.equal(routes.parse('#/settings/'+key).tab,key);
  for(const key of Object.keys(routes.reports)){
    const q={source:'My runs · openrouter',model:'a/b'};
    assert.deepEqual(routes.parse(routes.format('analytics/'+key,q)).params,q);
  }
});
