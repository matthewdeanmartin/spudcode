'use strict';
const {Linter}=require('eslint');
const engine=new Linter();
const patterns=[
  [/\b(?:innerHTML|outerHTML)\s*(?:\+?=)|insertAdjacentHTML\s*\(|document\.write\s*\(/,'Check HTML insertion. Prefer textContent for untrusted values.'],
  [/\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|EventSource)\s*\(|(?:url\(|src\s*=|href\s*=|action\s*=)\s*["']?(?:https?:)?\/\//i,'Review this network destination and bundle required assets locally.'],
  [/(?:src|href)\s*=\s*["']\/[^/]|file:\/\/|[a-z]:\\(?:Users|home)\\/i,'Use relative paths so the export can move.'],
  [/\b(?:sk-[a-z0-9_-]{16,}|gh[pousr]_[a-z0-9]{20,}|AKIA[A-Z0-9]{16})|BEGIN [A-Z ]*PRIVATE KEY/i,'Possible credential. Remove it before sharing.',true],
  [/\b(?:require\s*\(\s*['"](?:node:|fs['"])|process\.env\b)/,'Browser apps cannot use server dependencies.']
];
function scan(files){
  const findings=[];
  for(const [path,text] of Object.entries(files)){
    const report=(line,message,blocked=false)=>findings.push({path,line,message,blocked});
    if(/\.(csv|xlsx|pdf|docx|jsonl)$|(?:^|\/)(?:\.env|private-tests|transcript|session\.json)/i.test(path))
      report(1,'Exclude personal data, tests and transcripts from a published app.',true);
    if(/\.m?js$/i.test(path)){
      const issues=engine.verify(text,{languageOptions:{sourceType:'module'},rules:{'no-eval':'error','no-implied-eval':'error','no-new-func':'error','no-script-url':'error'}},{allowInlineConfig:false});
      for(const issue of issues.slice(0,10))report(issue.line,issue.message);
    }
    for(const [i,line] of text.split(/\r?\n/).entries()){
      for(const [re,message,hard] of patterns)if((hard||findings.length<40)&&re.test(line))report(i+1,message,hard);
    }
  }
  return {blocked:findings.some(f=>f.blocked),findings:findings.sort((a,b)=>Number(b.blocked)-Number(a.blocked)).slice(0,40)};
}
module.exports={scan};
