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
      tools.project.write('helper.py','def say(s): print(s)');
      tools.project.write('entry.py','from helper import say\nimport sys\nsay(open(sys.argv[1]).read()+sys.argv[2]+sys.stdin.read())');
      const cli=await tools.execute('run',{path:'entry.py',argv:['sample.txt','a b;$(echo injected)'],
        stdin:'end',fixtures:{'sample.txt':'start'},expect:{stdout:{equals:'starta b;$(echo injected)end\n'}}});
      assert.equal(cli.assertion.state,'passed',cli.text);
      assert.ok(!tools.project.names.includes('sample.txt'));
      const changes=await tools.execute('bash',{command:'echo changed > helper.py; rm broken.py; echo new > created.py; ln -s /etc/passwd link.py'});
      assert.match(changes.text,/Temporary changes discarded/);
      assert.deepEqual(Object.fromEntries(changes.discarded.map(c=>[c.path,c.action])),
        {'helper.py':'modified','broken.py':'removed','created.py':'created'});
      assert.equal(tools.project.read('helper.py'),'def say(s): print(s)');
      tools.project.write('state.py','import sys\nif len(sys.argv)>1: open("state.txt","w").write(sys.stdin.read())\nelse: print(open("state.txt").read())');
      const sequence=await tools.execute('run',{path:'state.py',steps:[
        {argv:['save'],stdin:'value',expect:{exit:0}},{expect:{stdout:{equals:'value\n'}}}]});
      assert.equal(sequence.assertion.state,'passed',sequence.text);
      assert.equal(sequence.steps.length,2);
      assert.equal((await tools.execute('run',{path:'state.py'})).ok,false);
      await assert.rejects(tools.execute('run',{path:'state.py',argv:[],steps:[{}]}),/inside each step/);
      const reject=await tools.execute('bash',{command:'test -f sample.txt',expect:{exit:'nonzero',stdout:{empty:true}}});
      assert.equal(reject.assertion.state,'passed',reject.text);
      const mismatch=await tools.execute('bash',{command:'printf wrong',expect:{stdout:{empty:true}}});
      assert.equal(mismatch.ok,false);
      assert.equal(mismatch.exit,0);
      const routed=await tools.execute('bash',{command:'run_tests',expect:{exit:0}});
      assert.equal(routed.issue,'preflight');
      const stable=await tools.execute('run_gate',{gate:'stability',repeat:2});
      assert.equal(stable.stability.state,'passed',stable.text);
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
