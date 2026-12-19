'use strict';
const assert=require('node:assert/strict');
module.exports=async function checkAgentLinks(base){
  const index=await fetch(base+'llms.txt');
  assert.equal(index.status,200);
  const links=new Set(Array.from((await index.text()).matchAll(/\]\(([^)]+)\)/g),m=>m[1]));
  assert.ok(links.has('docs/agents/runtime.md')&&links.has('llms-full.txt'));
  for(const name of links){
    const url=new URL(name,base);
    assert.ok(url.href.startsWith(base),name);
    const response=await fetch(url,{redirect:'error'});
    assert.equal(response.status,200,name);
    const text=await response.text();
    assert.ok(text.trim()&&!/^<!doctype html/i.test(text),name);
    if(name==='spudcode-capabilities.json')assert.equal(JSON.parse(text).version,require('../package.json').version);
  }
  console.log(links.size+' local agent links passed.');
};
