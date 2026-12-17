'use strict';
// Diagnostics only. Never translate, authorize or execute a command here.
function noMatch(shell,command,result){
  if(shell!=='bash'||result.exit!==1||!/^Exit 1\s*$/.test(result.text))return false;
  // Accept one plain search. Pipelines, substitutions, redirects, shell lists
  // and escaped input retain the process's ordinary failure.
  if(!/^(?:grep|rg)\s+/.test(command.trim())||/[\\\r\n$\x60]/.test(command.trim()))return false;
  const unquoted=command.trim().replace(/"[^"]*"|'[^']*'/g,'');
  return !/[;&|<>()"']/.test(unquoted);
}
function wrapperAdvice(name,command,result){
  if(result.ok||typeof command!=='string')return '';
  if(name==='node_e'&&/^\s*node(?:js)?\s+(?:-e|--eval)\b/.test(command))
    return 'node_e accepts raw JavaScript. Remove the node -e wrapper and its outer quotes.';
  if(name==='python_c'&&/^\s*python(?:3(?:\.\d+)?)?\s+-c\b/.test(command))
    return 'python_c accepts raw Python. Remove the python -c wrapper and its outer quotes.';
  if(name==='powershell'&&/^\s*(?:pwsh|powershell)\s+-(?:command|c)\b/i.test(command))
    return 'Pass the PowerShell source directly without the interpreter wrapper.';
  return '';
}
function commandAdvice(name,command,result){
  if(result.ok||typeof command!=='string')return '';
  const cmd=command.trim(),text=result.text||'';
  if(name==='bash'){
    if(/\b(?:grep|rg)\b/.test(cmd)&&/Is a directory/i.test(text))
      return 'For a directory search recursively, e.g. grep -rnF "term" .';
    if(/(?:^|\s)cd\s/.test(cmd)&&/cd:/.test(text))
      return 'Start from /tmp/project each call. Check the path with pwd and ls. Keep cd and dependent commands in one call.';
    if(/(?:rg|ripgrep): command not found/.test(text))return 'Try grep -rnF "term" . for a literal recursive search.';
  }
  const bash=/^(?:ls|cd|cat|pwd|find|echo|grep|rg|sed|awk|head|tail|wc|du|sort|printf)(?:\s|$)/.test(cmd);
  if(name==='python_c'){
    if(/;\s*(?:if|for|with|def|while|class|try)\b/.test(cmd)&&/SyntaxError/.test(text))
      return 'Python needs a newline before a compound statement and an indented body. Send multiline source directly, e.g.\nfor n in range(3):\n    print(n)';
    if(/NameError: name .* is not defined/.test(text))
      return 'Each python_c call starts a fresh interpreter. Include the required imports and definitions in this call.';
    if(bash||/^(?:python(?:3)?|node|bash|pwsh)\s/.test(cmd)||/SyntaxError/.test(text))
      return 'python_c accepts raw Python, including newlines. Omit shell syntax and the python -c wrapper. Example: from pathlib import Path; print(list(Path(".").rglob("*")))';
  }
  if(name==='node_e'&&(bash||/^(?:node|python3?|bash|pwsh)\s/.test(cmd)||/SyntaxError|ReferenceError/.test(text)))
    return 'node_e accepts raw JavaScript. Omit shell syntax and the node -e wrapper. Use the fs module for files. Example: console.log(process.cwd())';
  if(name==='powershell'&&(bash||/ParserError|CommandNotFoundException|NativeCommandExitException/.test(text)))
    return 'Use PowerShell 7 source directly. Try Get-ChildItem -File -Recurse or Select-String -Path ./file.txt -Pattern term. Unix command flags can differ.';
  return '';
}
module.exports={commandAdvice,wrapperAdvice,noMatch};
