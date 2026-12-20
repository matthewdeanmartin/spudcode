'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {diagnostics,account}=require('../bench/provider');
const {adapter}=require('../src/spud/router');
const {validate,defaults,apply}=require('../src/spud/tuning');
const {winner}=require('../bench/office/web/calibration');
const {loop}=require('../bench/office/web/ralph');
const {trial,suites}=require('../bench/office/web/run');
test('profile limits survive validation and dispatch, with explicit provider ceiling taking priority',async()=>{
  const p={...defaults(),name:'Test',scope:'harness',includeSampling:true,effort:'low',sampling:{max_tokens:16384}};
  const session={model:{provider:'openrouter'},tools:{}};
  apply(session,validate(p));
  const bodies=[];
  const transport=async(url,opt)=>{
    bodies.push(JSON.parse(opt.body));
    return {ok:true,status:200,json:async()=>({choices:[{finish_reason:'stop',message:{content:'done'}}]})};
  };
  for(const limits of [{},{max_tokens:8192}])await adapter('mock','unused-secret',transport,limits).chat([],[],undefined,session.tuning.sampling);
  assert.deepEqual(bodies.map(b=>b.max_tokens),[16384,8192]);
  assert.equal(bodies[0].reasoning.effort,'low');
  for(const x of [0,1.1,Infinity,131073])assert.throws(()=>validate({...p,sampling:{max_tokens:x}}));
});
test('cutoff evidence separates provider faults, missing counters, reasoning and response limits',async()=>{
  const provider=adapter('mock','unused-secret',async()=>{throw Error('secret')});
  await assert.rejects(provider.chat([],[]),/connection interrupted/);
  assert.deepEqual(diagnostics(provider).issues,['network']);
  assert.deepEqual(diagnostics({trace:[{finish:'length',tokens:20,reasoningTokens:23}]}).issues,['inconsistent counters']);
  const run={stopReason:'deadline',trace:[{status:502},{finish:'length'},{finish:'length',limit:20,tokens:20,reasoningTokens:1},
    {finish:'length',limit:20,tokens:20,reasoningTokens:19}]};
  assert.deepEqual(diagnostics(run),{issues:['provider','length (limit unknown)','response limit','reasoning dominated','deadline'],output:40,reasoning:20,cutoffs:3});
  assert.equal(account({...run,events:[{kind:'response',failed:true}],stopReason:'error',score:0}).score,null);
});
test('a pre-dispatch guard remains distinct from a provider outage',()=>{
  const r=account({stopReason:'error',providerError:true,trace:[{status:200}],score:4,
    events:[{kind:'response',failed:true},{kind:'error',text:'Pilot input limit'}]});
  assert.equal(r.score,null);
  assert.equal(r.partialScore,4);
  assert.equal(r.providerError,false);
  assert.deepEqual(r.diagnostics.issues,['harness input limit']);
});
test('website recovery lowers effort only on the guided retry',async()=>{
  const seen=[];
  const model={provider:'openrouter',id:'fixture',connect:async()=>model.id,chat:async(m,t,s,sampling)=>{
    seen.push(sampling);
    return {finish:'length',message:{content:''},usage:{completion_tokens:100,completion_tokens_details:{reasoning_tokens:95}}};
  }};
  const r=await trial(suites.sites[0],model,{website:async()=>{throw Error('fixture')}},{profile:null});
  assert.equal(r.stopReason,'truncated');
  assert.deepEqual(seen.map(s=>s.reasoning?.effort),[undefined,'low']);
  assert.equal(r.diagnostics.cutoffs,2);
});
test('calibration ignores held-out scores and keeps zeroes',()=>{
  const entry={id:'mock',phase:'invoice',condition:'alternate',score:0,cost:1,profile:'alt'};
  assert.equal(winner([entry,{...entry,phase:'hard',condition:'standard',score:21,profile:'wrong'}],'mock'),'alt');
});
test('repair starts from the last files and one public failure, without leaking previous context or private results',async()=>{
  let n=0;
  const rounds=await loop({goal:'Add feature',initial:{a:0},check:f=>f.a===2?'':'missing feature',
    attempt:async(files,prompt)=>{
      assert.equal(files.a,n);
      assert.equal(prompt.includes('missing feature'),n>0);
      assert.doesNotMatch(prompt,/private|previous message/);
      return {files:{a:++n},score:0,events:['previous message'],details:'private'};
    }});
  assert.deepEqual(rounds.map(r=>r.publicPass),[false,true]);
  assert.equal((await loop({goal:'x',initial:{},check:()=>{throw Error('unexpected')},attempt:async()=>({score:null})})).length,1);
});
