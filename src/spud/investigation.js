'use strict';
const {lines}=require('./explore');
const {engines,brief}=require('./shells');
const readers=['use_skill','list_files','read_file','search','find_references','read_project_spec'];
function permitted(name){return readers.includes(name)||Object.hasOwn(engines,name)}
function instructions(tools){
  const commands=tools.schemas.map(t=>t.function.name).filter(n=>Object.hasOwn(engines,n));
  return 'Investigate without changing the project. Inspect relevant files, then answer. Check line numbers before citing path:line. Count blank lines. Report gaps instead of guessing. '+
    (commands.length?brief(commands).replace('Use file tools to save edits. ',''):'');
}
// Only reject demonstrably impossible references. Never inspect a private answer key.
function invalidCitations(text,project){
  const files=project.snapshot(),wrong=new Set();
  for(const m of text.matchAll(/(?:^|[\s(*\x60])(?:\.\/|\/tmp\/project\/)?([\w./-]+\.[a-z0-9]+):L?(\d+)\b/gim)){
    const [_,name,n]=m;
    if(!Object.hasOwn(files,name)||Number(n)<1||Number(n)>lines(files[name]).length)wrong.add(name+':'+n);
    if(wrong.size>=4)break;
  }
  return [...wrong];
}
class Investigation{
  constructor(){
    this.seen=new Set();
    this.repeated=0;
    this.checked=false;
    this.finish='';
  }
  observe(result){
    // Count recurring content even if the command spelling has changed.
    const content=result.text.trim();
    if(this.seen.has(content)||!result.ok)this.repeated++;
    else this.repeated=0;
    this.seen.add(content);
    if(this.repeated===2)return 'No new evidence in two calls. Inspect a different source, verify your references or answer with what you know.';
  }
  reminder(turn,max,calls,budget){
    if(!this.finish&&(turn===max||calls>=budget))this.finish=turn===max?'Turn limit approaching':'Tool budget reached';
    if(this.finish)return this.finish+'. Give your final answer now using the evidence already gathered. No more tools. Follow the original answer format.';
    if(turn===max-3&&calls)return 'Three tool turns left. Verify uncertain paths and line numbers, then answer.';
  }
}
module.exports={Investigation,permitted,instructions,invalidCitations};
