'use strict';
const {createHash}=require('node:crypto');

// Normalize runner results outside the untrusted process. Preserve raw
// transcripts for the caller's independent exact-output comparison.
function check(id,source,run,expected,stats) {
  const actual=(run?.stdout||'').replace(/\r\n/g,'\n').replace(/\n$/,'');
  const kind=!run ? 'missing' : run.error==='ETIMEDOUT' ? 'timeout' :
    run.diagnostic ? 'syntax' : run.error || run.status!==0 || run.stderr ? 'error' :
    expected!==undefined && expected!==actual ? 'wrong' : 'pass';
  const diagnostic=run?.diagnostic || run?.error || run?.stderr ||
    (kind==='wrong' ? JSON.stringify({expected,actual}) : kind==='pass' ? '' : actual);
  return {id,kind,ms:run?.ms,exit:run?.status,diagnostic:diagnostic.slice(-600),
    hash:createHash('sha256').update(source).digest('hex'),...stats};
}
async function verify(env,source,fixtures) {
  const results=[];
  for (const id of env.profile.checks) {
    const item=Object.hasOwn(fixtures,id) && fixtures[id];
    if (!item) {results.push(check(id,source));continue;}
    const unit=typeof item.unit==='string';
    if (unit ? !item.unit.trim() || env.profile.profile==='sqlite' :
        typeof item.input!=='string'||typeof item.expected!=='string') throw new Error('Invalid fixture '+id);
    const response=await env.execute({source,compile:true,inputs:unit?[]:[item.input],unit:item.unit});
    const r=Array.isArray(response)?response[0]:response;
    const result=check(id,source,r,unit?undefined:item.expected,env.metrics.at(-1));
    result.feedback=require('./feedback').feedback(env.profile.profile,id,r,item);
    results.push(result);
  }
  return {passed:results.length>0 && results.every(c=>c.kind==='pass'),results};
}
module.exports={verify,check};
