'use strict';
// Single-file, text-only unified hunks. Never use a diff header as a filesystem path.
function applyDiff(source,patch){
  const nl=source.includes('\r\n')?'\r\n':'\n';
  const lines=source.replace(/\r\n/g,'\n').split('\n');
  const trailing=lines.at(-1)==='';
  if(trailing)lines.pop();
  const changes=patch.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
  const out=[];
  let i=0,cursor=0,edits=0;
  if(changes[0]?.startsWith('--- ')&&changes[1]?.startsWith('+++ '))i=2;
  while(i<changes.length){
    const m=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@.*$/.exec(changes[i++]);
    if(!m)throw Error('Expected @@ -start,count +start,count @@');
    const old=Number(m[2]??1),next=Number(m[4]??1);
    const pos=Number(m[1])-(old?1:0);
    if(pos<cursor||pos>lines.length)throw Error('Invalid hunk position');
    while(cursor<pos)out.push(lines[cursor++]);
    const start=out.length;
    if(start!==Number(m[3])-(next?1:0))throw Error('Invalid destination offset');
    while(i<changes.length&&!changes[i].startsWith('@@ ')){
      const line=changes[i++],op=line[0],value=line.slice(1);
      if(![' ','-','+'].includes(op))throw Error('Invalid hunk line');
      if(op!=='+'&&lines[cursor++]!==value)throw Error('Stale context. Read the file again.');
      if(op!=='-')out.push(value);
      if(op!==' ')edits++;
    }
    if(cursor-pos!==old||out.length-start!==next)throw Error('Hunk length mismatch');
  }
  if(!edits)throw Error('No edits supplied');
  return out.concat(lines.slice(cursor)).join(nl)+(trailing&&(out.length||cursor<lines.length)?nl:'');
}
function recommendation(tool,count){
  return (count>1?'Repeated edit failure. Change strategy or stop and report the blocker. ':'Edit rejected. ')+
    'Read the current file. '+(tool==='patch'?'Retry with a unique exact match or use apply_diff with checked line context. ':'Try patch with an exact unique anchor. ')+
    'For a short file, write_file can replace the entire file. Preserve unrelated work.';
}
module.exports={applyDiff,recommendation};
