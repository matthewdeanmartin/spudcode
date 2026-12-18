'use strict';
(async()=>{
  const notice=document.querySelector('#notice');
  try{
    const token=location.hash.slice(1);
    history.replaceState(null,'','/');
    const headers={'Content-Type':'application/json'};
    const res=await fetch('/bootstrap',{method:'POST',headers:token?{...headers,Authorization:'Bearer '+token}:headers,body:'{}'});
    const {prefix,error}=await res.json();
    if(!res.ok)throw Error(error);
    for(const [mode,title,text] of [
      ['sandbox','Docker','Open the full library with Docker, in-browser and edit-only projects.'],
      ['browser','In browser','Create and save websites, JavaScript, WebAssembly or Python applets without Docker.'],
      ['studio','Temporary browser studio','Experiment in this tab only. Download the project before closing.'],
      ['workspace','Edit only','Agents can edit files without running commands. You can preview browser projects and benchmark browser applets.']
    ]){
      const item=document.createElement('button');
      item.type='button';item.className='usa-button usa-button--outline';
      const label=document.createElement('strong');
      label.textContent=title;
      item.append(label,text);
      item.onclick=async()=>{
        const choices=document.querySelectorAll('button');
        choices.forEach(el=>el.disabled=true);
        notice.textContent='Opening '+title+'…';
        try{
          const res=await fetch(prefix+'open',{method:'POST',headers,body:JSON.stringify({mode})});
          const result=await res.json();
          if(!res.ok)throw Error(result.error);
          location.assign(result.url);
        }catch(e){notice.textContent=e.message;choices.forEach(el=>el.disabled=false)}
      };
      notice.before(item);
    }
    addEventListener('pageshow',()=>{notice.textContent='';document.querySelectorAll('button').forEach(el=>el.disabled=false)});
  }catch(e){notice.textContent=e.message}
})();
