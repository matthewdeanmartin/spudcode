'use strict';
async function appletRunner(origin,measure=()=>{},mount=document.body){
  const frame=document.createElement('iframe');
  frame.hidden=true;
  frame.src=origin+'/';
  const loaded=new Promise((ok,fail)=>{frame.onload=ok;frame.onerror=fail});
  mount.append(frame);
  await loaded;
  const {port1,port2}=new MessageChannel();
  frame.contentWindow.postMessage({},origin,[port2]);
  const pending=new Map();
  port1.onmessage=({data:{id,reply}})=>pending.get(id)?.(reply);
  function execute(job,signal){
    signal?.throwIfAborted();
    if(job.inspect){
      // A hidden iframe has no layout. Keep the diagnostic view offscreen.
      frame.hidden=false;
      frame.style.cssText='position:fixed;left:-2000px;top:0;border:0;height:680px;width:'+(job.width===375?375:900)+'px';
    }
    const id=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      function cancel(){
        port1.postMessage({id,cancel:true});
        finish({error:signal?.aborted?'Cancelled':'Worker timed out'});
      }
      const timer=setTimeout(cancel,job.transform!==undefined?5000:job.target==='python'||job.target==='python-cli'||job.snippets&&job.command?90000:30000);
      function finish({result,metrics,error}){
        clearTimeout(timer);
        pending.delete(id);
        signal?.removeEventListener('abort',cancel);
        if(metrics)measure(metrics);
        if(error)reject(Error(error));
        else resolve(result);
      }
      pending.set(id,finish);
      signal?.addEventListener('abort',cancel,{once:true});
      port1.postMessage({id,job});
    });
  }
  return {execute,frame,close(){for(const finish of pending.values())finish({error:'Closed'});port1.close();frame.remove()}};
}
