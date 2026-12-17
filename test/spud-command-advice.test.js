'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {commandAdvice,noMatch}=require('../src/spud/command-advice');
const fail={ok:false,exit:1,text:'Exit 1\nSyntaxError: invalid syntax'};
test('real interpreter mistakes get concise feedback without changing commands',()=>{
  for(const cmd of ['echo hello','ls -la /tmp/project','find . -type f','python3 -c "print(1)"']){
    assert.match(commandAdvice('python_c',cmd,fail),/raw Python/);
    assert.equal(commandAdvice('python_c',cmd,{ok:true}),'');
  }
  assert.match(commandAdvice('python_c','import os; for f in os.listdir(): print(f)',fail),/indent/);
  assert.match(commandAdvice('node_e','cd /tmp/project && ls -l',fail),/raw JavaScript/);
  assert.match(commandAdvice('powershell','find . -exec du {} +',fail),/Get-ChildItem/);
  assert.equal(commandAdvice('powershell','echo hello',{ok:true}),'');
  assert.match(commandAdvice('bash','grep x .',{text:'grep: .: Is a directory'}),/recursive/);
});
test('preserve diagnostics and status for compound or ambiguous search commands',()=>{
  const empty={exit:1,text:'Exit 1\n'};
  for(const command of ['grep x . | cat','cd src && grep x f','grep x f; false','grep x f 2>/dev/null','grep x f\nfalse','false'])assert.equal(noMatch('bash',command,empty),false);
  assert.equal(noMatch('bash','grep -n "name" f',empty),true);
  assert.equal(noMatch('bash','grep -n "def main()" lib/old.py',empty),true);
  assert.equal(noMatch('bash','rg foo',empty),true);
  assert.equal(noMatch('powershell','grep x f',empty),false);
  assert.equal(noMatch('bash','grep x f',fail),false);
});
