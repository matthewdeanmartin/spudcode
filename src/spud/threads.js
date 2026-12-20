'use strict';
// A transcript belongs to a conversation. Files and revisions belong to its project.
class Threads{
  static timing(rows,busy){
    let cost,ms=0,calls=0,tokens=0,timed=0,lastRate,waitingSince,last;
    for(const e of rows){
      if(e.kind==='input')waitingSince=e.at;
      if(e.kind==='response'||e.kind==='stop'){
        waitingSince=undefined;
        if(e.kind==='response'&&Number.isFinite(e.ms)){
          ms+=e.ms;calls++;last=e;
        }else last=null;
      }
      if(e.kind==='usage'){
        if(Number.isFinite(e.cost))cost=(cost||0)+e.cost;
        const duration=e.ms??last?.ms;
        if(!last&&Number.isFinite(duration)){ms+=duration;calls++}
        if(Number.isFinite(e.output)&&duration>0){
          tokens+=e.output;timed+=duration;
        }
        lastRate=Number.isFinite(e.decodeTps)?e.decodeTps:undefined;
        last=null;
      }
    }
    return {...(cost===undefined?{}:{cost}),ms,calls,tokens,timed,lastRate,waitingSince:busy?waitingSince:undefined};
  }
  static page(rows,{before,after,all}){
    const range=before?rows.filter(e=>e.seq<before):after?rows.filter(e=>e.seq>after):rows;
    const page=all&&!after?range:after&&!before?range.slice(0,200):range.slice(-200);
    return page.map(({messages,message,tools,output,args,content,...e})=>{
      if(e.kind==='usage'||e.kind==='result')return {...e,output};
      if(e.kind==='request'||e.kind==='skipped')return {...e,args};
      if(e.kind==='input')return {...e,received:Array.isArray(messages)?messages.filter(m=>m?.role==='tool').length:0};
      if(e.kind==='response')return {...e,batch:message?.tool_calls?.length};
      if(e.kind==='tool'&&e.changed&&e.toolMs==null)return {...e,content};
      return e;
    });
  }
  constructor(data){
    this.items=data?.items||[];
    this.active=data?.active;
    if(!this.items.length)this.create('First session');
    if(!this.current||this.current.archived)throw Error('Invalid active conversation');
  }
  get current(){return this.items.find(t=>t.id===this.active)}
  get list(){return this.items.map(({id,title,archived,events})=>({id,title,archived,count:events.length}))}
  title(value){
    if(typeof value!=='string'||!value.trim()||value.length>80||/[\x00-\x1f]/.test(value))throw Error('Enter a session title up to 80 characters');
    return value.trim();
  }
  create(title){
    const item={schemaVersion:2,id:this.items.length+1,title:this.title(title),events:[],history:[],archived:false};
    this.items.push(item);
    this.active=item.id;
  }
  append(event){
    const rows=this.current.events;
    rows.push({...event,seq:rows.length+1});
  }
  get(id){
    const item=this.items.find(t=>t.id===Number(id));
    if(!item)throw Error('Unknown session');
    return item;
  }
  change({op,title,id}){
    if(op==='new')return this.create(title);
    const item=this.get(id??this.active);
    if(op==='rename')item.title=this.title(title);
    else if(op==='open'){
      item.archived=false;
      this.active=item.id;
    }else if(op==='archive'){
      item.archived=true;
      if(this.active===item.id){
        const next=this.items.find(t=>!t.archived);
        if(next)this.active=next.id;
        else this.create('New session');
      }
    }else throw Error('Unknown session action');
  }
  // Keep only recent user/answer pairs. Never replay tool responses as instructions.
  remember(history,version){
    const t=this.current;
    t.version=version;
    t.history=history.slice(-6).map(({role,content})=>({role,content:String(content).slice(-2048)}));
  }
  resume(version){
    const t=this.current;
    if(t.version!==version&&(t.history.length||t.notes?.length)){
      delete t.checkpoint;
      t.history=[];t.notes=[];
      this.append({kind:'warning',at:Date.now(),text:'Project files changed. Starting with fresh model context. Earlier messages remain in the transcript.'});
    }
    return t.history.filter(m=>['user','assistant'].includes(m.role)).slice(-6);
  }
}
module.exports={Threads};
