'use strict';
// Exercise actual test reporters against a known defect in each public template.
const assert=require('node:assert/strict');
const {prepare}=require('./managed');
const {verify}=require('../src/managed/checks');
const templates=require('./templates');
async function main() {
  for(const [name,t] of Object.entries(templates)) {
    const env=await prepare('version=1\nprofile="'+name+'"\nentry="'+t.entry+'"\nchecks=["probe"]');
    const source=t.source.replace('Hi ','Bye ').replace('ORDER BY name','ORDER BY name DESC');
    assert.notEqual(source,t.source);
    const report=await verify(env,source,{probe:t});
    assert.equal(report.passed,false);
    const {feedback:f}=report.results[0];
    if(name==='bash') {
      assert.equal(f.test,'route');
      assert.match(f.command,/greet/);
    } else {
      assert.match(f.expected,/Ada/);
      assert.match(f.actual,name==='sqlite'?/Ben/:/Bye/);
    }
    console.log(name, f.kind);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
