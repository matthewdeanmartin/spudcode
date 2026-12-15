'use strict';
// Docker plus a loopback-only scripted model. No credentials or real inference.
const http = require('node:http');
const assert = require('node:assert/strict');
const {run} = require('./single-file');
const {fromJSON} = require('../bench/python-contract');

async function smoke() {
  const contract = fromJSON({
    filename:'reverse.py',specification:'Read one line and print its characters in reverse order.',
    examples:[{input:'abc\n',expected:'cba'},{input:'x\n',expected:'x'}],
    hidden:[{input:'blind-case\n',expected:'esac-dnilb'}],
  });
  const prompts = [];
  const responses = ['print(input())','print(input()[::-1])','print(','print(input()[::-1])'];
  const server = http.createServer(async (req,res)=>{
    let raw = '';
    for await (const chunk of req) raw+=chunk;
    const body = JSON.parse(raw);
    prompts.push(body);
    const content = responses.shift();
    res.end(JSON.stringify({choices:[{message:{content},finish_reason:'stop'}]}));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const options = {...contract,model:'mock',provider:'local',port:server.address().port,save:()=>{}};
    const guided = await run({...options,mode:'guided'});
    assert.equal(guided.selected,1);
    assert.deepEqual(guided.attempts.map(a=>a.grade.score),[0,1]);
    assert.equal(prompts.length,2);
    const broken = await run({...options,mode:'draft'});
    assert.equal(broken.reason,'syntax_error');
    assert.equal(prompts.length,3);
    const clean = await run({...options,mode:'draft'});
    assert.equal(clean.attempts[0].grade.score,1);
    assert.equal(prompts.length,4);
    for (const body of prompts) {
      assert.equal(body.model,'mock');
      assert.equal(body.tools,undefined);
      assert.doesNotMatch(JSON.stringify(body),/blind-case|esac-dnilb|game\.py/);
    }
    console.log('Docker and loopback smoke passed for draft, syntax failure, repair and held-out grading.');
  } finally { server.close(); }
}
smoke().catch(e=>{console.error(e);process.exitCode=1;});
