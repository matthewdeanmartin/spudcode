'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {report,family,diagnosis}=require('../src/spud/tool-metrics');
const {summarizeTools}=require('../ui/tool-report');
const {stepHelp}=require('../ui/replay');

test('command families use launch positions and keep inline probes distinct',()=>{
  assert.equal(family('cd /tmp && python3 -c "print(1)"'),'Python -c');
  assert.equal(family('printf hi | python main.py'),'Python other');
  assert.equal(family('python3 -m pytest -q'),'pytest');
  assert.equal(family('node -e "print(1)"'),'Node -e');
  assert.equal(family('pwsh -NoProfile -File main.ps1'),'PowerShell');
  assert.equal(family('echo "python3 -c"'),'Other shell');
  assert.equal(family('node -v && npm install jest'),'Package tools');
  assert.equal(family(''),'Unknown');
});

test('shell status, program failures, and contradictory diagnostics stay separate',()=>{
  const failed=text=>diagnosis({ok:false,text});
  assert.equal(failed('bash: -c: line 1: unexpected EOF'),'Bash syntax');
  assert.equal(failed('bash: line 1: python: command not found'),'Missing python alias');
  assert.equal(failed('bash: line 1: cd: /workspace: No such file or directory'),'Failed cd');
  assert.equal(failed('Traceback (most recent call last):'),'Program or test diagnostic');
  assert.equal(failed('Exit null\nETIMEDOUT'),'Timeout');
  assert.equal(diagnosis({ok:true,text:'Exit 0\nnot ok 1 - store'}),'Zero with error signal');
  assert.equal(diagnosis({ok:true,text:'Exit 0\n# fail 0'}),'');
});

test('metrics project only call labels and link back to the original event',()=>{
  const r=report({id:'one',model:'local',app:'reader',events:[
    {kind:'request',name:'bash',id:2,args:{command:'python3 -c "secret"'}},
    {kind:'transition',to:'probe'},
    {kind:'tool',name:'bash',id:2,ok:true,text:'secret',seq:15},
    {kind:'tool',name:'bash',id:3,target:'ls',ok:true,text:'secret'},
    {kind:'tool',name:'write_file',id:4,ok:false,text:'TDD red'}
  ]});
  assert.doesNotMatch(JSON.stringify(r),/secret/);
  assert.equal(r.calls[0].seq,15);
  assert.equal(r.calls[1].family,'Other shell');
  assert.equal(r.calls[2].issue,'Workflow hold');
  const rows=[r,{...r,id:'two',calls:[]},{...r,id:'three',model:'unseen',calls:[]}];
  const {models,calls}=summarizeTools(rows,'bash','Python -c');
  assert.equal(calls.length,1);
  assert.equal(models.get('local').used,1);
  assert.equal(models.get('local').runs,2);
  assert.equal(models.get('unseen').calls,0);
  const more={...r,calls:[{tool:'bash',ok:false}]};
  const m=summarizeTools([r,more],'bash').models.get('local');
  assert.equal(m.sumRate/m.used,0.5);
  assert.equal(m.ok/m.calls,2/3);
});

test('step explanations describe bookkeeping, time and test-first gates',()=>{
  const inspect=stepHelp({kind:'transition',from:'work',to:'inspect'});
  assert.match(inspect,/rejected edits/);
  assert.match(inspect,/elapsed since task start/);
  assert.match(stepHelp({kind:'stage',stage:'red'}),/assertion/);
  assert.equal(stepHelp({kind:'tool'}),'');
});
