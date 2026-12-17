'use strict';
const engines={
  bash:'Bash',powershell:'PowerShell 7',python_c:'Python 3 -c',node_e:'Node.js -e'
};
const choices=['auto','tools','all',...Object.keys(engines)];
function select(shell,stack){
  if(shell==='tools')return [];
  if(typeof shell==='string'&&shell.includes(',')){
    const parts=shell.split(',');
    if(parts.every(k=>Object.hasOwn(engines,k))&&new Set(parts).size===parts.length)return parts;
  }
  if(!choices.includes(shell))throw Error('Choose '+choices.join(', '));
  if(shell==='auto')return [stack==='powershell'?'powershell':'bash'];
  return shell==='all'?Object.keys(engines):[shell];
}
function brief(names){
  if(!names.length)return 'Use structured project tools only. Commands unavailable. Run tests through run_tests.';
  return 'Linux Docker. Each call starts in a fresh /tmp/project containing current files. Use relative paths. /tmp is writable. cd and shell writes last only for this call. Use file tools to save edits. Offline, no installs. python = python3. '+
    names.map(n=>n+' runs '+engines[n]).join(', ')+'. Pass raw code in command. ';
}
// Fast feedback for recognizable mistakes. This is deliberately not a security filter.
// Only split simple shell lists outside quoted text. The container remains isolated.
function segments(text){
  let quote='',part='';
  const result=[];
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='\\'&&quote!=="'"){part+=ch+(text[++i]||'');continue}
    if(quote){if(ch===quote)quote='';part+=ch;continue}
    if(ch==="'"||ch==='"')quote=ch;
    if(/[;|&\n]/.test(ch)){result.push(part.trim());part=''}
    else part+=ch;
  }
  result.push(part.trim());
  return result;
}
function redirect(shell,command,stack){
  const line=command.trim();
  if(!line||command.includes('\0')||Buffer.byteLength(command)>65536)
    return {error:'Provide nonempty command text up to 64 KiB.'};
  if(shell==='python_c'||shell==='node_e')return;
  if(shell==='bash'){
    if(/^(list_files|run_tests|memory_load)(?:\s+\{\})?$/.test(line))return {tool:line.split(/\s/)[0],args:{}};
    const gate=/^run_gate\s+(?:gate=)?(layout|syntax|tests|unit)$/.exec(line);
    if(gate)return {tool:'run_gate',args:{gate:gate[1]==='unit'?'tests':gate[1]}};
    const file=/^read_file\s+(?:path=)?([\w./-]+)$/.exec(line);
    if(file)return {tool:'read_file',args:{path:file[1]}};
    if(/^node:test(?:\s+[\w./-]+)*(?:\s+2>&1)?$/.test(line))return {command:line.replace(/^node:test/,'node --test')};
  }
  for(const part of segments(line)){
    const cmd=part.replace(/^(?:sudo\s+)?(?:\/[\w./-]+\/)?/,'');
    if(/^(?:(?:npm|pnpm|yarn)\s+(?:install|i|ci|add|uninstall|init|update|exec)|npx|(?:python3?\s+-m\s+)?pip3?\s+install|apt(?:-get)?\s+(?:-\w+\s+)*(?:install|update)|gem\s+install|Install-(?:Module|Package|PSResource))\b/i.test(cmd))
      return {error:'Offline snapshot. Package setup cannot persist. Call run_tests with {} for project tests.'+
        (stack==='javascript'?' Node includes node:test and node --test.':stack==='python'?' Python includes pytest here.':'')};
  }
}
module.exports={engines,select,choices,brief,redirect};
