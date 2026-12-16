'use strict';
const assert=require('node:assert/strict');

// Node fetch has no browser cookie jar. Simulate the one-use launch exchange.
module.exports=async function client(url){
  const {origin,hash}=new URL(url);
  const exchange=()=>fetch(origin+'/bootstrap',{
    method:'POST',headers:{origin,authorization:'Bearer '+hash.slice(1),'content-type':'application/json'},body:'{}'
  });
  const response=await exchange();
  assert.equal(response.status,200);
  const {prefix}=await response.json();
  const cookie=response.headers.get('set-cookie').split(';')[0];
  function post(path,input={},headers={}){
    return fetch(origin+prefix+path,{
      method:'POST',headers:{origin,cookie,'content-type':'application/json',...headers},body:JSON.stringify(input)
    });
  }
  return {post,exchange,response,origin};
};
