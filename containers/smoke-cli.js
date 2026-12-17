'use strict';
const assert=require('node:assert/strict');
const {toolbox}=require('../src/spud/tools');
const {grade}=require('../bench/cli');
const fixtures={
  password:String.raw`import argparse, secrets, string
p=argparse.ArgumentParser()
p.add_argument('--length', type=int, default=16)
p.add_argument('--classes', default='lower,upper,digit,symbol')
p.add_argument('--exclude', default='')
a=p.parse_args()
pools=dict(lower=string.ascii_lowercase,upper=string.ascii_uppercase,digit=string.digits,symbol='!@#$%')
sets=[''.join(c for c in pools.get(k,'') if c not in a.exclude) for k in a.classes.split(',')]
if not all(sets) or len(sets)>a.length: p.error('impossible')
out=[secrets.choice(s) for s in sets]
out += [secrets.choice(''.join(sets)) for i in range(a.length-len(sets))]
secrets.SystemRandom().shuffle(out)
print(''.join(out))
`,
  reader:String.raw`import argparse, json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('file',type=Path)
p.add_argument('--page',type=int,default=1)
p.add_argument('--size',type=int,default=10)
p.add_argument('--load')
p.add_argument('--save')
a=p.parse_args()
f=Path(__file__).with_name('bookmarks.json')
marks=json.loads(f.read_text()) if f.exists() else {}
if a.load: a.page=marks.get(a.load,0)
if min(a.page,a.size)<=0:p.error('invalid')
if a.save:
    marks[a.save]=a.page
    f.write_text(json.dumps(marks))
start=(a.page-1)*a.size
for n,s in enumerate(a.file.read_text(encoding='utf-8').splitlines()[start:start+a.size], start+1):
    print(f'{n}: {s}')
`
};
async function main(){
  const tools=await toolbox({mode:'sandbox',template:'python-cli'});
  const execute=tools.worker.execute;
  const challenge=require('../bench/cli').challenge('reader',true,tools);
  tools.setExamples(challenge.contract.probe);
  tools.project.write('main.py',fixtures.reader);
  tools.project.write('tests/test_cli.py','def broken(');
  assert.equal((await tools.execute('run_gate',{gate:'syntax'})).ok,false);
  assert.equal((await tools.execute('run_gate',{gate:'examples'})).ok,true);
  for(const [app,body] of Object.entries(fixtures)){
    const score=async source=>grade(app,{'main.py':source},execute);
    const good=await score(body);
    assert.equal(good.checks.length,9);
    assert.ok(good.passed,JSON.stringify(good));
    if(app==='reader'){
      const wrong=body.replace('if a.load: a.page','if a.load: a.file=Path("test book.txt"); a.page');
      assert.equal((await grade(app,{'main.py':wrong},execute,undefined,false,'v2')).passed,true);
      const current=await score(wrong);
      assert.equal(current.rubric,'v3');
      assert.deepEqual(current.checks.map(c=>c.passed),[true,true,true,true,true,true,true,false,true]);
    }
    const empty=await score('raise SystemExit(1)');
    assert.equal(empty.checks.filter(c=>c.passed).length,0);
    const broken=await score(app==='reader'?body.replace("Path(__file__).with_name","Path"):body.replace('if c not in a.exclude','').replace("print(''.join(out))","print('!' if a.exclude else ''.join(out))"));
    assert.deepEqual(broken.checks.map(c=>c.passed),app==='reader'?[true,true,true,true,true,true,false,false,false]:
      [true,true,true,true,false,true,false,true,true]);
    const fake=await score(app==='reader'?
      'import sys\nif len(sys.argv)>2: sys.exit(2)\nprint("junk")':
      'import sys\nif len(sys.argv)>1: sys.exit(2)\nprint("Abcdefghijklm1!Q")');
    assert.equal(fake.checks.filter(c=>c.passed).length,0);
    console.log(app,'reference 9, broken',broken.checks.filter(c=>c.passed).length,'empty and false-positive controls 0');
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
