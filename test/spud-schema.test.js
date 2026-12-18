'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const schema=require('../src/spud/schema');
test('v1 migration preserves revision identity, strips non-dialogue context and rejects future versions',()=>{
  const old={version:1,threads:{items:[{version:'hash',history:[{role:'system',content:'no'},{role:'user',content:'yes'}]}]}};
  const saved=schema.project(old);
  assert.equal(saved.version,2);
  assert.equal(old.version,1);
  assert.equal(saved.threads.items[0].version,'hash');
  assert.deepEqual(saved.threads.items[0].history,[{role:'user',content:'yes'}]);
  assert.deepEqual(schema.project(saved),saved);
  assert.throws(()=>schema.project({...old,version:3}),/Unsupported/);
  assert.throws(()=>schema.recording({artifact:{schemaVersion:3}}),/Unsupported/);
  assert.throws(()=>schema.recording({checkpoint:{schemaVersion:3}}),/Unsupported/);
});
