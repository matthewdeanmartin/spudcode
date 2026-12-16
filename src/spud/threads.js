'use strict';
// A transcript belongs to a conversation. Files and revisions belong to its project.
class Threads{
  static page(rows,{before,after}){
    const range=before?rows.filter(e=>e.seq<before):after?rows.filter(e=>e.seq>after):rows;
    const page=after&&!before?range.slice(0,200):range.slice(-200);
    return page.map(({messages,message,tools,output,args,content,...e})=>e.kind==='usage'?{...e,output}:e);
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
    const item={id:this.items.length+1,title:this.title(title),events:[],history:[],archived:false};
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
      t.history=[];t.notes=[];
      this.append({kind:'warning',at:Date.now(),text:'Project files changed. Starting with fresh model context. Earlier messages remain in the transcript.'});
    }
    return t.history.filter(m=>['user','assistant'].includes(m.role)).slice(-6);
  }
}
module.exports={Threads};
