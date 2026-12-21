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
