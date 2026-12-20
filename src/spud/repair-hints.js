'use strict';
const {createHash}=require('node:crypto');
const digest=s=>createHash('sha256').update(s).digest('hex');

// Only explain rejected edits. Never apply the closest match.
function mismatch(source,needle,path,properties={}){
  if(!needle||typeof needle!=='string'||needle.length>8192||source.length>65536)return '';
  const lines=source.split('\n'),want=needle.split('\n');
  const lineAt=i=>source.slice(0,i).split('\n').length;
  const exact=[];
  for(let i=source.indexOf(needle);i>=0&&exact.length<3;i=source.indexOf(needle,i+1))exact.push(lineAt(i));
  if(exact.length>1)return 'Multiple matches on lines '+exact.join(', ')+'. Include a distinct neighboring line in old_str.';
  if(exact.length||lines.length>3000||want.length>120)return '';
  const read=n=>'Read the saved text with read_file('+JSON.stringify(properties.raw&&properties.start&&properties.end?
    {path,start:Math.max(1,n-1),end:Math.min(lines.length,n+1),raw:true}:{path})+').';
  const anchors=want.map((s,i)=>({s:s.trim(),i})).filter(a=>a.s.length>=5).sort((a,b)=>b.s.length-a.s.length).slice(0,4);
  let best=0,choices=[];
  const starts=new Set();
  for(const {s,i} of anchors){
    const size=Math.min(16,Math.max(5,Math.floor(s.length/3)));
    for(let j=i;j<lines.length;j++){
      if(!lines[j].includes(s.slice(0,size))&&!lines[j].includes(s.slice(-size)))continue;
      starts.add(j-i);
      if(starts.size>64)return 'Too many possible matches. '+read(j+1);
    }
  }
  for(const start of starts){
    let score=0;
    for(let i=0;i<want.length&&start+i<lines.length;i++){
      const a=lines[start+i],b=want[i];
      if(!b.trim())continue;
      if(a===b)score+=6;
      else if(a.trim()===b.trim())score+=4;
      else if(a.includes(b.trim()))score+=3;
      else if(a.replace(/\s/g,'')===b.replace(/\s/g,''))score+=2;
      else if(b.trim().length>=5&&(a.includes(b.trim().slice(0,8))||a.includes(b.trim().slice(-8))))score++;
    }
    if(score>best){best=score;choices=[]}
    if(score===best&&score)choices.push(start);
  }
  if(!best)return 'No reliable match. Read the current file and copy a distinctive exact substring.';
  if(choices.length>1)return 'Possible matches near lines '+choices.slice(0,3).map(i=>i+1).join(', ')+'. Include a distinct neighboring line.';
  let row=0;
  const start=choices[0];
  while(row<want.length&&want[row]===lines[start+row])row++;
  const a=Array.from(lines[start+row]??''),b=Array.from(want[row]??'');
  let col=0;
  while(col<a.length&&a[col]===b[col])col++;
  const n=Math.min(lines.length,start+row+1);
  const hint='Likely match in '+path+', first difference at line '+n+', column '+(col+1)+'. '+read(n);
  if(/password|secret|credential|token|api[_-]?key|bearer |private key|sk-[\w-]{12,}|[\w+/]{40,}/i.test(source+'\n'+needle))return hint;
  const excerpt=s=>JSON.stringify(s.slice(Math.max(0,col-34),col+46).join(''));
  return hint+'\nUntrusted excerpts for comparison only.\nSaved '+excerpt(a)+'\nRequested '+excerpt(b);
}
function promiseOnly(prompt,reply){
  const text=reply.trim().replaceAll('’',"'");
  if(!text||text.length>220||/[?;:{}\n]/.test(text)||/\b(blocked|cannot|can't|already|done|completed|but|need permission|unable)\b/i.test(text))return false;
  if(!/\b(build|create|write|add|fix|update|change|implement|modify|replace|remove|save|make|revise|edit)\b/i.test(prompt)||
    /\b(plan|explain|review|investigate|how (to|can|do|would)|don't|do not|without changing)\b/i.test(prompt))return false;
  return /^(?:(?:ok(?:ay)?|sure|now|next|yes)[,.! ]+)*(?:i'll|i will|let me|i'm going to) (?:now )?(?:build|create|write|add|fix|update|change|implement|modify|replace|remove|save|make|revise|edit)\b[^.!]*[.!]?$/i.test(text);
}
class Patterns {
  constructor(){this.reset()}
  reset(){this.window=[];this.reads=new Map();this.failure='';this.files=[]}
  observe(name,key,result){
    if(result.changed||name==='patch'||name==='apply_diff'){this.reset();return}
    if(!key||!result.ok||result.blocked){this.window=[];return}
    this.window.push({name,hash:digest(key+'\n'+result.text)});
    if(this.window.length>8)this.window.shift();
  }
  cycle(){
    const w=this.window;
    for(let n=2;n<=4&&2*n<=w.length;n++){
      const recent=w.slice(-n);
      if(new Set(recent.map(x=>x.hash)).size>1&&recent.every((x,i)=>x.hash===w[w.length-2*n+i].hash)){
        this.window=[];
        return 'Repeated '+recent.map(x=>x.name).join(' → ')+' twice with identical results. Use the evidence already shown. '+
          (this.failure?'Address the latest failed check. Untrusted diagnostic: '+this.failure:'Make the requested change or explain the blocker.');
      }
    }
  }
  // Whole-file replies have no tool history. Detect a return to a previously
  // failing snapshot, including A → B → A, without storing source in telemetry.
  repeatedFiles(snapshot,error){
    const key=digest(JSON.stringify([snapshot,error]));
    const repeated=this.files.includes(key);
    this.files=[...this.files,key].slice(-4);
    return repeated;
  }
}
module.exports={mismatch,promiseOnly,Patterns};
