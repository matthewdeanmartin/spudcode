'use strict';
// Two scripted edits for integration tests. No provider, key or inference.
function demoModel(){
  let step=0;
  const id='Scripted walkthrough';
  return {id,endpoint:'No inference',demo:true,models:async()=>[id],connect:async()=>id,
    async chat(){
      function edit(path,old_str,new_str){
        return {message:{tool_calls:[{id:'change'+step,type:'function',function:{
          name:'patch',arguments:JSON.stringify({path,old_str,new_str})}}]}};
      }
      switch(++step){
        case 1:return edit('test/app.test.mjs','assert.ok(app)',"assert.equal(app.title, 'Welcome')");
        case 2:return edit('src/app.mjs','export {};',"export const title = 'Welcome';");
        default:return {message:{content:'The scripted repair is complete. Inspect the checks, compare the files, then undo the turn to restore the starter.'}};
      }
    }};
}
module.exports={demoModel};
