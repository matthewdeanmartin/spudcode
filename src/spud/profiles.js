'use strict';
const templates=require('./legacy-starters');
// The test command is fixed by the selected profile. A separate shell tool
// can run probes inside a throwaway copy of the same files.
const profiles={
 python:['test_service.py','python3 -B -m pytest -q --tb=short','Python, Flask, pytest'],
 javascript:['service.test.mjs','node --test','Node ESM, Hono, node:test, HTML/CSS'],
 ruby:['test_service.rb','ruby test_service.rb','Ruby, Sinatra, Minitest'],
 bash:['unit.bats','bats unit.bats','Bash, Bats'],
 powershell:['Greet.Tests.ps1','pwsh -NoProfile -NonInteractive -Command "Invoke-Pester -CI"','PowerShell 7, Pester'],
 sqlite:['fixture.sql',null,'SQLite, query takes schema and inserts on stdin']
};
function profile(name){
  if(!Object.hasOwn(profiles,name))throw Error('Unknown profile. Choose '+Object.keys(profiles).join(', '));
  const [test,command,description]=profiles[name];
  return {...templates[name],name,test,command,description};
}
function scaffold(project,p){
  project.write(p.entry,p.source);
  project.write(p.test,p.unit||p.input);
}
module.exports={profile,scaffold};
