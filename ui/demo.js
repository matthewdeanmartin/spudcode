'use strict';
// Static adapter. All data comes from the public release bundle and browser storage.
(()=>{
  const {runs,templates,about}=window.datasetSpud;
  const key='spudcode.pages.v1';
  let saved={projects:[],current:null},persistent=true;
  try{saved=JSON.parse(localStorage.getItem(key))||saved}catch{persistent=false}
  function save(){
    try{localStorage.setItem(key,JSON.stringify(saved))}
    catch{persistent=false;throw Error('Browser storage unavailable. Changes last only for this tab.')}
  }
  const current=()=>saved.projects.find(p=>p.name===saved.current);
  window.SpudDemo=async(action,x)=>{
    const p=current();
    switch(action){
      case 'about':return about;
      case 'runs':return {rows:runs,busy:false};
      case 'benchmark':return runs.find(r=>r.id===x.id);
      case 'templates':return {items:templates};
      case 'state':return {library:true,name:p?.name,template:p?.template,files:Object.keys(p?.files||{}),persistent};
      case 'projects':return {items:saved.projects,root:persistent?'this browser only':'temporary tab memory'};
      case 'switch':{
        const name=x.name.trim();
        const old=saved.projects.find(item=>item.name.toLowerCase()===name.toLowerCase());
        if(x.open&&!old)throw Error('Missing project');
        if(!x.open){
          if(old||!/^\p{L}[\p{L}\p{N} _-]{0,59}$/u.test(name))throw Error('Choose a unique name beginning with a letter.');
          const t=templates.find(t=>t.id===x.id);
          saved.projects.unshift({name,template:t.id,updated:Date.now(),version:1,files:{...t.files}});
        }
        saved.current=name;save();return {};
      }
      case 'snapshot':return {files:{...p?.files},version:p?.version,name:p?.name};
      case 'edit':
        if(!p||p.version!==x.version||!Object.hasOwn(p.files,x.path))throw Error('Refresh this file first.');
        if(new TextEncoder().encode(x.content).length>65536)throw Error('Maximum 64 KiB per file');
        p.files[x.path]=x.content;p.version++;p.updated=Date.now();save();return {};
      case 'reset':localStorage.removeItem(key);location.reload();return {};
      default:throw Error('Requires the installed app.');
    }
  };
})();
