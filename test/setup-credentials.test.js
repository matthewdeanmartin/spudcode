'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Router}=require('../src/spud/router');
const key='fixture-credential-only';
test('key validation precedes storage, rejects redirects, preserves old key and redacts response metadata',async()=>{
  let saved=null,valid=true;
  const store=()=>({setPassword:v=>saved=v,deleteCredential:()=>saved=null});
  const router=new Router({},async(url,init)=>{
    assert.equal(url,'https://openrouter.ai/api/v1/key');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Bearer '+key);
    return Response.json({data:{usage:.1,limit:1,limit_remaining:.9,label:key}},{status:valid?200:401});
  });
  const call=x=>router.credentials(x,store,()=>{});
  const result=await call({action:'save',key,remember:true});
  assert.equal(saved,key);assert.equal(result.info.limit_remaining,.9);
  assert.ok(!JSON.stringify([router,router.status(),result]).includes(key));
  valid=false;
  await assert.rejects(call({action:'save',key,remember:true}),/401/);
  const model=router.client('pear');
  await call({action:'forget'});
  assert.equal(saved,null);assert.equal(router.status().ready,false);
  await assert.rejects(model.chat([],[]),/Sign in/);
  await assert.rejects(new Router({disabled:true}).credentials({action:'login',limit:1}),/disabled/);
});
test('OAuth binds a one-time callback to a private verifier and never returns a credential',async t=>{
  let challenge;
  const router=new Router({},async(url,init)=>{
    if(url.endsWith('/key'))return Response.json({data:{usage:0}});
    assert.equal(url,'https://openrouter.ai/api/v1/auth/keys');
    const body=JSON.parse(init.body);
    assert.equal(require('node:crypto').createHash('sha256').update(body.code_verifier).digest('base64url'),challenge);
    return Response.json({key});
  });
  t.after(()=>router.close());
  const login=await router.credentials({action:'login',limit:1});
  const params=new URL(login.url).searchParams;
  challenge=params.get('code_challenge');
  assert.equal(params.get('limit'),'1');assert.equal(params.has('code_verifier'),false);
  const callback=params.get('callback_url');
  assert.equal((await fetch(new URL('/wrong',callback))).status,404);
  assert.equal((await router.credentials({action:'finish'})).waiting,true);
  assert.equal((await fetch(callback+'?code=abc')).status,200);
  const r=await router.credentials({action:'finish'});
  assert.equal(r.source,'this session');assert.ok(!JSON.stringify(r).includes(key));
  await assert.rejects(router.credentials({action:'finish'}));
});
