'use strict';
// Replay a real piped CLI transcript with reading pauses. No PTY or user files.
const fs=require('node:fs'),{spawnSync}=require('node:child_process');
const args=['bin/spud.js','--mode','workspace','--template','bash'];
const commands=['/files','/show lib/app.sh','/edit lib/app.sh','  :','  echo Ready','/diff','/undo','/show lib/app.sh','/quit'];
function capture(steps){
  const result=spawnSync(process.execPath,args,{input:steps.join('\n')+'\n',encoding:'utf8',
    env:{...process.env,SPUD_ENDPOINT:'http://127.0.0.1:18800/v1'}});
  if(result.status||result.stderr)throw Error(result.stderr||'CLI failed');
  return result.stdout.replace(/\r?\n/g,'\r\n');
}
let time=0,previous='';
const cast=[{version:2,width:96,height:32,title:'SpudCode · inspect, edit and undo'}];
function emit(text,pause){if(text)cast.push([Number((time+=pause).toFixed(2)),'o',text])}
emit('$ node '+args.join(' ')+'\r\n',0);
for(const end of [0,1,2,5,6,7,8,9]){
  if(end===5)emit('› /edit lib/app.sh\r\n',1);
  else if(end)emit('› '+commands[end-1]+'\r\n',1.4);
  const output=capture(commands.slice(0,end));
  if(!output.startsWith(previous))throw Error('Unstable transcript');
  let chunk=output.slice(previous.length);
  if(end===5)chunk=chunk.replace('Unique text › ','Unique text ›   :\r\n')
    .replace('Replacement (empty deletes) › ','Replacement (empty deletes) ›   echo Ready\r\n');
  emit(chunk,0.2);
  previous=output;
}
fs.mkdirSync('docs/public/media',{recursive:true});
fs.writeFileSync('docs/public/media/cli.cast',cast.map(x=>JSON.stringify(x)).join('\n')+'\n');
