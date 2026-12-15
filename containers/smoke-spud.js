'use strict';
const assert=require('node:assert/strict');
const {toolbox}=require('../src/spud/tools');
async function main(){
  for(const stack of Object.keys(require('./templates'))){
    const tools=await toolbox({mode:'sandbox',stack,starter:true});
    const r=await tools.execute('run_tests',{},AbortSignal.timeout(30000));
    console.log(stack,r.ok,r.text.slice(-300));
    assert.ok(r.ok,stack);
    if(stack==='python'){
      const probe=await tools.execute('bash',{command:'id -u; test ! -e /var/run/docker.sock && test -z "$OPENROUTER_API_KEY" && touch disposable'});
      assert.ok(probe.ok&&probe.text.includes('1000'));
      assert.ok((await tools.execute('bash',{command:'test ! -f disposable'})).ok);
      tools.project.write('broken.py','import spud_does_not_exist');
      const bad=await tools.execute('run',{path:'broken.py'});
      assert.ok(!bad.ok&&bad.exit===1&&bad.text.includes('ModuleNotFoundError'));
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
