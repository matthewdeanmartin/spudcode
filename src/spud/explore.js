'use strict';
function lines(text){
  if(!text)return [];
  const rows=text.split(/\r\n|\n|\r/);
  if(!rows.at(-1))rows.pop();
  return rows;
}
function list(project,{sort,descending=false}={}){
  if(sort!==undefined&&!['bytes','lines','name'].includes(sort))throw Error('Sort by name, bytes or lines');
  const rows=project.names.map(name=>{
    const text=project.read(name);
    return {name,bytes:Buffer.byteLength(text),lines:lines(text).length};
  });
  if(sort||descending)rows.sort((a,b)=>{
    const order=sort&&sort!=='name'?a[sort]-b[sort]:a.name.localeCompare(b.name);
    return descending?-order:order;
  });
  return rows.map(r=>r.name+' · '+r.bytes+' bytes · '+r.lines+' lines').join('\n')||'(empty)';
}
function integer(v,fallback,min,max=Number.MAX_SAFE_INTEGER){
  if(v===undefined)return fallback;
  if(!/^\d+$/.test(String(v))||Number(v)<min||Number(v)>max)
    throw Error('Expected an integer from '+min+(max===Number.MAX_SAFE_INTEGER?' upwards':' to '+max));
  return Number(v);
}
function read(project,{path,start,end,raw}){
  const text=project.read(path);
  const plain=raw===true||raw==='true';
  if(raw!==undefined&&!plain&&raw!==false&&raw!=='false')throw Error('Choose raw true or false');
  if(plain&&start===undefined&&end===undefined)return text;
  const rows=lines(text);
  const first=integer(start,1,1),last=integer(end,rows.length,1);
  if(!rows.length&&start===undefined&&end===undefined)return '(empty file)';
  if(first>rows.length||first>last)throw Error('Invalid range. '+path+' has '+rows.length+' lines.');
  if(plain)return text.match(/[^\r\n]*(?:\r\n|\n|\r|$)/g).slice(first-1,last).join('');
  const out=[];
  let size=0;
  for(let i=first;i<=Math.min(last,rows.length);i++){
    const line=i+': '+rows[i-1];
    if(size+line.length>8192&&out.length){out.push('Continue with start='+i);break}
    out.push(line);size+=line.length+1;
  }
  return out.join('\n');
}
function search(project,{query,context}){
  if(!query)throw Error('Provide nonempty literal search text');
  const radius=integer(context,1,0,3),out=[];
  let matches=0;
  for(const path of project.names){
    const rows=lines(project.read(path)),shown=new Set();
    for(let i=0;i<rows.length;i++)if(rows[i].includes(query)){
      if(++matches>25)return out.join('\n')+'\nMore matches. Narrow the query.';
      for(let j=Math.max(0,i-radius);j<=Math.min(rows.length-1,i+radius);j++){
        if(shown.has(j))continue;
        shown.add(j);
        const pos=rows[j].indexOf(query),offset=Math.max(0,pos-50);
        out.push(path+':'+(j+1)+(pos>=0?': ':'- ')+(offset?'…':'')+rows[j].slice(offset,offset+150));
      }
    }
  }
  return out.join('\n')||'No matches';
}
module.exports={lines,list,read,search};
