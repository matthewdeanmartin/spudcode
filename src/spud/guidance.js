'use strict';
function settings(env=typeof process==='undefined'?{}:process.env){
  const n=Number(env.SPUD_CHECK_EVERY??3);
  return {repair:env.SPUD_TOOL_MODE!=='strict',hints:env.SPUD_HINTS!=='0',...(env.SPUD_OUTPUT_DIFF==='1'?{outputDiff:true}:{}),
    every:Number.isSafeInteger(n)&&n>=0&&n<=48?n:3};
}
function advice(name,result,stack){
  const text=result.text||'';
  if(result.ok&&!(name==='bash'&&/exit: [1-9]\d*\s*$/.test(text)))return '';
  if(name==='bash'&&/run_tests: (?:command )?not found/.test(text))
    return 'Call the run_tests tool with {} directly. It is not a shell command.';
  if(stack==='javascript'&&/node:test: (?:command )?not found|EUNSUPPORTEDPROTOCOL/.test(text))
    return 'Use the run_tests tool with {} or node --test. node:test is an import, not a command or npm package.';
  if(stack==='python'&&/Namespace.*has no attribute/.test(text))
    return 'Check the parser options and dest names against the attributes read by the implementation.';
  if(stack==='python'&&/NameError: name .* is not defined/.test(text))
    return 'Read the reported function and define the missing name or use its existing binding. Check imports and spelling.';
  if(stack==='python'&&/(?:python: (?:command )?not found|No such file or directory: ['"]python['"])/i.test(text))
    return 'Use python3 here. In Python tests use sys.executable for subprocesses.';
  if(stack==='javascript'&&/node:test|describe is not defined|expect is not defined/.test(text)&&/does not provide|not defined|not a function/.test(text))
    return "Use import { test, describe } from 'node:test' and import assert from 'node:assert/strict'.";
  if(/(?:No such file or directory|can.t open file|cd: .*not found|FileNotFoundError)/i.test(text))
    return 'Each command starts at the project root in a fresh copy. Use list_files and relative paths. Use write_file for persistent files or create and read a fixture in one command.';
  if(/Read-only file system|Permission denied|EACCES|EROFS/i.test(text))
    return 'Use /tmp for scratch data in this command only. Use file tools to save project changes.';
  if(/ENOBUFS|output limit/.test(text))return 'Limit diagnostic output. Use run_tests for a short summary.';
  if(name==='run_gate'&&/Choose layout/.test(text))return 'Use gate="tests" to run the configured test suite.';
  return '';
}
function compact(text){
  const lines=String(text).split('\n').map(l=>l.trim()).filter(Boolean);
  const cause=lines.findLast(l=>/Error:|Exception:|FAILED |^not ok |^Exit \d|Public CLI examples failed/.test(l));
  return (cause||lines.join(' ')).slice(0,320);
}
module.exports={settings,advice,compact};
