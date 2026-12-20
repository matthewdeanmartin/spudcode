'use strict';
// Only the controller owns the session. A worker gets a copy of the inputs.
let shell;
async function page(job){
  const {form,fields,button,output}=render(job.files);
  if(Array.isArray(job.initial))fields.forEach((field,i)=>field.value=job.initial[i]);
  let response;
  form.onsubmit=e=>{
    e.preventDefault();
    response=new Promise((resolve,reject)=>{
      const worker=new Worker('/worker.js');
      const timer=setTimeout(()=>end({error:'Calculation timed out'}),10000);
      function end({error,result}){
        worker.terminate();clearTimeout(timer);
        output.textContent=error||String(result?.[0]);
        if(error)reject(Error(error));
        else resolve(result?.[0]);
      }
      worker.onmessage=e=>end(e.data);
      worker.onerror=()=>end({error:'Calculation failed'});
      worker.postMessage({target:'web',source:job.source,inputs:[fields.map(f=>f.valueAsNumber)]});
    });
    response.catch(()=>{});
  };
  const result=[];
  for(const input of job.inputs){
    fields.forEach((f,i)=>f.value=input[i]);
    response=null;
    button.click();
    if(!response)throw Error('Submit button did not submit the form');
    result.push(await response);
  }
  return result;
}
// Inspect the same sanitized page and the same public inputs a user sees.
// This runs on the isolated renderer origin and never receives private cases.
async function inspect(job){
  let values,error;
  try{values=await page(job)}catch(e){error=e.message}
  const findings=[];
  const form=document.querySelector('form');
  const controls=[...document.querySelectorAll('input, button, output')];
  if(!form)findings.push('Add a form');
  for(const name of ['people','minutes','rate']){
    const input=form?.querySelector('input[name="'+name+'"]');
    if(!input||input.type!=='number')findings.push('Add input type=number name='+name+' inside form');
    else if(!input.labels?.length&&!input.getAttribute('aria-label'))findings.push('Wrap '+name+' in a label');
  }
  if(!form?.querySelector('button:not([type]),button[type=submit],input[type=submit]'))findings.push('Add a submit button inside form');
  if(!document.querySelector('output'))findings.push('Add output for the calculated cents');
  if(!document.querySelector('style')?.sheet?.cssRules.length)findings.push('Write styles in style.css');
  if(document.documentElement.scrollWidth>innerWidth)findings.push('Horizontal overflow at '+innerWidth+'px');
  const tree=controls.slice(0,12).map(el=>{
    const rect=el.getBoundingClientRect(),css=getComputedStyle(el);
    const name=el.name||el.tagName.toLowerCase();
    const label=el.getAttribute('aria-label')||el.labels?.[0]?.innerText||el.innerText||el.value||'';
    if(!rect.width||!rect.height||css.visibility==='hidden'||Number(css.opacity)===0)findings.push('Make '+name+' visible');
    if(el.disabled)findings.push('Enable '+name);
    if(el.tagName!=='OUTPUT'&&rect.width&&rect.height){
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      if(y>=0&&y<innerHeight&&!el.contains(document.elementFromPoint(x,y)))findings.push(name+' may be covered or outside the viewport');
    }
    return [el.type||el.tagName.toLowerCase(),name,label.trim().slice(0,45),Math.round(rect.width)+'x'+Math.round(rect.height)].join(' ');
  });
  return {width:innerWidth,tree,findings,error,values};
}
addEventListener('message',({source,ports})=>{
  if(source!==parent||!ports[0])return;
  const port=ports[0],workers=new Map();
  port.onmessage=({data:{id,job,cancel}})=>{
    if(cancel){
      workers.get(id)?.terminate();workers.delete(id);
      if(shell){shell.terminate();shell=null}
      return;
    }
    if(job.display&&job.target==='web')render(job.files,true);
    const command=job.command!==undefined;
    if(!command&&job.target==='page'){
      (job.inspect?inspect(job):page(job)).then(result=>port.postMessage({id,reply:{result}}),
        e=>port.postMessage({id,reply:{error:e.message}}));
      return;
    }
    const worker=command?(shell??=new Worker('/worker.js')):new Worker(job.transform!==undefined?'/transform.js':'/worker.js');
    workers.set(id,worker);
    function finish(reply){
      workers.delete(id);
      if(!command)worker.terminate();
      port.postMessage({id,reply});
    }
    if(job.transform!==undefined){
      // The script cannot commit by sending a forged global postMessage.
      const channel=new MessageChannel();
      channel.port1.onmessage=e=>{channel.port1.close();finish(e.data)};
      worker.onerror=e=>{channel.port1.close();finish({error:e.message||'Worker failed'})};
      worker.postMessage(job,[channel.port2]);
      return;
    }
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>finish({error:e.message||'Worker failed'});
    worker.postMessage(job);
  };
},{once:true});
