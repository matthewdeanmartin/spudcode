'use strict';
const {Session}=require('./session');
const types=require('./project-types');
function archive(p){
  if(p.template==='session'||p.environment==='conversation')return false;
  return p.runtime?['docker','wasm'].includes(p.runtime.target):!['browser'].includes(p.environment)||p.template==='browser';
}
function conversion(p){
  if(p.runtime?.target==='docker')return {runtime:{...p.runtime,target:'python',shell:'tools'},files:p.files};
  if(p.template==='browser'&&p.files['index.html']){
    const files={'app.js':'','style.css':''};
    for(const [name,text] of Object.entries(p.files)){
      if(name==='index.html'||!/^tests?\//.test(name)&&/\.(m?js|css|json|txt|csv|md)$/.test(name))files[name]=text;
    }
    return {runtime:{task:'modular',target:'site',shell:'tools'},files};
  }
  return null;
}
async function copy(library,{name,token,destination},model){
  const p=library.read(name);
  if(p.token!==token)throw Error('Project changed. Refresh before copying.');
  const data=conversion(p);
  if(!data)throw Error('No compatible browser runtime. Review the archived source.');
  const tools=await types.prepare('workspace',data);
  tools.project.replace(data.files);
  const session=new Session({model,tools,inspect:true});
  session.environment='browser';
  library.attach(session,destination);
  return {name:session.name};
}
module.exports={archive,conversion,copy};
