'use strict';
// Served only on the isolated runner origin with the shared text validator prefixed.
onmessage=({data:{files,transform,probe,state},ports})=>{
  const send=ports[0].postMessage.bind(ports[0]);
  try{
    if(probe){
      const logs=[];
      const log=(...parts)=>{
        if(logs.length<25)logs.push(parts.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ').slice(0,500));
      };
      const api=Object.freeze({list:()=>Object.keys(files),csv:path=>{
        if(!Object.hasOwn(files,path)||!path.endsWith('.csv'))throw Error('Choose a project CSV.');
        const data=Papa.parse(files[path],{header:true,delimiter:',',skipEmptyLines:true});
        if(data.errors.length)throw Error(data.errors[0].message);
        return data.data;
      },read:path=>{
        if(!Object.hasOwn(files,path))throw Error('Unknown file');
        return files[path];
      }});
      const value=new Function('project','console','state','"use strict";\n'+transform)(api,Object.freeze({log,warn:log,error:log}),state);
      if(value?.then)throw Error('Use synchronous code.');
      send({result:{text:JSON.stringify({logs,value}).slice(0,4000),state}});
      return;
    }
    const project=Modular.project(files);
    const ops=[];
    function edit(op){
      if(ops.length>=256)throw Error('Limit the script to 256 edits.');
      project.apply([op]);ops.push(op);
    }
    const api=Object.freeze({
      list:()=>project.names,read:project.read,search:project.search,
      write:(path,content)=>edit({op:'write',path,content}),
      patch:(path,from,to)=>edit({op:'patch',path,from,to}),
      move:(path,to)=>edit({op:'move',path,to}),
      remove:path=>edit({op:'remove',path})
    });
    const result=new Function('project','"use strict";\n'+transform)(api);
    if(result?.then)throw Error('Use synchronous code.');
    send({result:{ops,text:String(JSON.stringify(result)??'Done').slice(0,2000)}});
  }catch(e){send({error:String(e.message||e).slice(0,500)})}
};
