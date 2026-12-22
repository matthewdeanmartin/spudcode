'use strict';
// Grade each saved version for the person watching. The model never sees these
// results, and the final score still comes from the final files.
function watch({session,app,grade,emit,update}){
  if(!update)return {finish:()=>undefined};
  let last=JSON.stringify(app.project.snapshot()),best;
  session.beforeTurn=async signal=>{
    const files=app.project.snapshot(),key=JSON.stringify(files);
    if(key===last)return;
    last=key;
    let checks;
    try{checks=await grade(files,signal)}
    catch{signal.throwIfAborted();return}
    if(!checks?.length)return;
    const score=checks.filter(c=>c.passed).length,total=checks.length,at=Date.now();
    emit({kind:'grade',at,score,total,failed:checks.filter(c=>!c.passed).map(c=>c.name)});
    if(!best||score>best.score){best={score,total,at,files};update({best})}
  };
  // Keep an earlier version only when it beat what the model finished with.
  return {finish:score=>best?.score>score?best:undefined};
}
module.exports={watch};
