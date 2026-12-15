'use strict';
// Explicitly remote, one creation pass per model. No model credential enters Docker.
const fs = require('node:fs');
const path = require('node:path');
const {worker,benchmark} = require('./run');
const returning = [
  ['qwen/qwen3.5-9b','primeintellect'],
  ['mistralai/ministral-3b-2512','mistral'],
  ['mistralai/ministral-8b-2512','mistral'],
  ['ibm-granite/granite-4.2-8b','coreweave'],
];
const original = [['meta-llama/llama-3.1-8b-instruct','groq'],...returning];
const additions = [
  ['liquid/lfm-3-1.7b','liquid'],
  ['prism-ml/ternary-bonsai-2-9b','darkbloom'],
  ['qwen/qwen3-vl-8b-instruct','parasail'],
  ['google/gemma-3-12b-it','deepinfra'],
  ['qwen/qwen3-14b','deepinfra'],
  ['mistralai/ministral-14b-2512','mistral'],
];
const targets = [...original,...additions];

function selectTargets(args) {
  if (!args.length) return original;
  if (args.length === 1 && args[0] === '--ten') return [...returning,...additions];
  if (args.some(id=>!targets.some(([model])=>model===id))) throw new Error('Unknown benchmark model');
  return targets.filter(([id])=>args.includes(id));
}

function makeRelay(model,provider,key,trace) {
  return async (body,signal)=>{
    if (trace.length >= 24) {
      trace.limitReached = true;
      return {status:429,body:{error:{message:'Request limit reached'}}};
    }
    const event = {toolsOffered:body.tools?.length || 0,max:body.max_tokens};
    trace.push(event);
    const start = performance.now();
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions',{
        method:'POST',redirect:'error',signal,
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
        body:JSON.stringify({...body,model,provider:{only:[provider],allow_fallbacks:false}})
      });
      event.status = response.status;
      const json = await response.json().catch(()=>({error:{code:'invalid_json'}}));
      const choice = json.choices?.[0];
      if (!response.ok || !choice || json.error || choice.error) {
        event.error = (json.error || choice?.error)?.code || 'missing choice';
        // Let SmallCode do its normal retry and export any draft already saved.
        return {status:response.ok ? 502 : response.status,
          body:{error:{message:'OpenRouter request failed',code:event.error}}};
      }
      event.provider = json.provider;
      event.finish = choice.finish_reason;
      event.requestedTools = choice.message?.tool_calls?.map(c=>c.function?.name) || [];
      event.input = json.usage?.prompt_tokens;
      event.output = json.usage?.completion_tokens;
      event.cost = json.usage?.cost;
      return {status:200,body:json};
    } finally {event.ms = Math.round(performance.now()-start);}
  };
}

function sessionError(trace,result) {
  if (trace.limitReached) return 'Request limit reached';
  if (result.exitCode !== 0 || trace.at(-1)?.error || !trace.some(e=>e.toolsOffered && e.finish))
    return 'Incomplete agent session. Check request trace and any saved draft.';
  if (!result.details.source?.trim()) return 'No submission. Missing or empty game.py';
}

async function main() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('Set OPENROUTER_API_KEY on the host');
  delete process.env.OPENROUTER_API_KEY;
  const selected = selectTargets(process.argv.slice(2));
  const root = path.resolve(__dirname,'../.smallcode/benchmarks');
  fs.mkdirSync(root,{recursive:true});
  const dir = fs.mkdtempSync(path.join(root,'router-'));
  console.log(dir);
  for (const [model,provider] of selected) {
    const trace = [];
    const relay = makeRelay(model,provider,key,trace);
    const file = path.join(dir,provider+'-'+model.split('/')[1]+'.json');
    const report = {model,provider,trace,startedAt:new Date().toISOString()};
    const start = performance.now();
    console.log('Starting',model);
    try {
      report.result = await benchmark(async (role,input)=>{
        const t = performance.now();
        const output = await worker(relay,model,role,input);
        report[role+'Ms'] = Math.round(performance.now()-t);
        return output;
      },()=>{});
      report.error = sessionError(trace,report.result);
      if (report.error) process.exitCode = 1;
    } catch (err) {
      report.error = err.message;
      process.exitCode = 1;
    }
    report.wallMs = Math.round(performance.now()-start);
    fs.writeFileSync(file,JSON.stringify(report,null,2),{flag:'wx'});
    console.log(model,report.error || report.result.details.summary,report.result?.elapsedMs,
      report.wallMs,trace.length,'requests',trace.map(e=>e.provider).filter(Boolean).at(-1),
      'USD',trace.reduce((s,e)=>s+(e.cost||0),0));
    if (trace.some(e=>[401,402,403].includes(e.status))) break;
  }
}

module.exports = {makeRelay,targets,selectTargets,sessionError};
if (require.main===module) main().catch(err=>{console.error(err.message);process.exitCode=1;});
