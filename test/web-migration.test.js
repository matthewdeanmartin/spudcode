'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const ledger=require('../spec/web-migration.json');
test('Every registered web migration has a destination',()=>{
  for(const [key,value] of Object.entries(require('../scripts/web-migration.cjs')()))assert.equal(ledger[key],value,key);
  for(const [key,value] of Object.entries(ledger)){
    if(value.startsWith('archive:'))assert.ok(value.slice(8).trim(),key);
    else if(value.startsWith('port:'))assert.ok(ledger['project/'+value.slice(5)]||ledger['applet/'+value.slice(5)],key);
    else assert.notEqual(require('../ui/routes').parse('#/'+value).page,'missing',key);
  }
});

test('all public briefs fit a standard task and omit hidden fixtures',()=>{
  const {brief}=require('../bench/public-brief');
  const catalog=require('../bench/office/web/catalog');
  for(const entry of catalog.catalog){
    const task=catalog.find(entry.id);
    const text=brief({...entry,entry:'app.js',prompt:task.prompt,data:task.data,examples:task.cases?.slice(0,1),hidden:'HIDDEN-SECRET'});
    assert.ok(Buffer.byteLength(text)<32768,entry.id);
    assert.doesNotMatch(text,/HIDDEN-SECRET|undefined/);
    assert.match(text,/run_tests/);
  }
});
