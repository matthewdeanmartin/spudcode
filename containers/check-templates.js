'use strict';
const {prepare}=require('./managed');
const {verify}=require('../src/managed/checks');
const templates=require('./templates');
const assert=require('node:assert/strict');

async function main(names) {
  for (const profile of names.length?names:Object.keys(templates)) {
    const item=templates[profile];
    const env=await prepare('version=1\nprofile="'+profile+'"\nentry="'+item.entry+'"\nchecks=["sample"]');
    const good=await verify(env,item.source,{sample:item});
    console.log(profile,good);
    assert.ok(good.passed);
    const broken=await verify(env,'??? broken (',{sample:item});
    assert.ok(!broken.passed);
  }
}
main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
