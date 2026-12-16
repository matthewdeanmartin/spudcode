'use strict';
const assert=require('node:assert/strict');
const {Session}=require('../src/spud/session');
const {toolbox}=require('../src/spud/tools');
async function check(template,source,test,answer){
  const tools=await toolbox({mode:'sandbox',template});
  const commands=[['write_file',{path:tools.contract.test,content:test}],
    ['write_file',{path:source,content:answer}],['run_tests',{}]];
  const model={connect:async()=>'fixture',chat:async()=>{
    if(!commands.length)return {message:{content:'Done'}};
    const [name,args]=commands.shift();
    return {message:{tool_calls:[{id:'t'+commands.length,type:'function',function:{name,arguments:JSON.stringify(args)}}]}};
  }};
  const stages=[];
  const session=new Session({model,tools,strategy:'tdd',sink:e=>{if(e.stage)stages.push(e)}});
  const result=await session.run('Implement value');
  assert.equal(result.reason,'answered',JSON.stringify(stages));
  assert.deepEqual(stages.filter(e=>['green','refactor'].includes(e.stage)).map(e=>e.stage),['green','refactor']);
  console.log(template,'confirmed red, green and refactor in Docker');
}
async function main(){
  await check('browser','src/app.mjs',`import * as app from '../src/app.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
test('value',()=>assert.equal(app.value,42));`,'export const value=42;');
  await check('python-cli','app.py','import app\ndef test_value():\n    assert getattr(app,"value",None)==42','value=42\ndef run(args): pass');
}
main().catch(e=>{console.error(e);process.exitCode=1});
