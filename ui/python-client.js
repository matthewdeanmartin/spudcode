'use strict';
const byId=id=>document.getElementById(id);
const run=byId('run'),stop=byId('stop'),input=byId('input'),output=byId('output');
let source,worker,timer;
function finish(text){
  clearTimeout(timer);worker?.terminate();worker=null;
  output.textContent=text;stop.disabled=true;run.disabled=!source;
}
stop.onclick=()=>finish('Stopped');
run.onclick=()=>{
  try{
    const data=JSON.parse(input.value);
    output.textContent='Loading Python…';run.disabled=true;stop.disabled=false;
    worker=new Worker('./worker.js');
    worker.onmessage=e=>finish(e.data.error||JSON.stringify(e.data.result[0],null,2));
    worker.onerror=e=>finish(e.message||'Python failed to start');
    timer=setTimeout(()=>finish('Time limit reached.'),90000);
    worker.postMessage({target:'python',source,inputs:[data]});
  }catch(e){finish(e.message)}
};
byId('file').onchange=async e=>{
  const file=e.target.files[0];
  if(file&&file.size<=4194304)input.value=await file.text();
  else if(file)output.textContent='Use a JSON file up to 4 MiB.';
};
Promise.all(['function.json','input.json'].map(file=>fetch(file).then(r=>r.json()))).then(([code,example])=>{
  source=code;input.value=JSON.stringify(example,null,2);run.disabled=false;
}).catch(()=>finish('Serve this folder from a dedicated static HTTP origin.'));
