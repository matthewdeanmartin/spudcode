'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const ui=path.resolve(__dirname,'../ui');

test('application surfaces use shared prompts and confirmations',()=>{
  for(const name of fs.readdirSync(ui).filter(file=>/\.(js|html)$/.test(file))){
    const source=fs.readFileSync(path.join(ui,name),'utf8');
    assert.doesNotMatch(source,/\b(?:alert|confirm|prompt)\s*\(/,name+' should use feedback or SpudUI.decide');
  }
});

test('both local entry points load shared components before the application',()=>{
  for(const [page,entry] of [['index','shell'],['studio','studio']]){
    const html=fs.readFileSync(path.join(ui,page+'.html'),'utf8');
    assert.match(html,/href="\/components.css"/);
    assert.ok(html.includes('/components.js')&&html.indexOf('/components.js')<html.indexOf('/'+entry+'.js'));
  }
});
