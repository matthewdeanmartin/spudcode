'use strict';
// A fixed browser walkthrough. No provider endpoint, API key or inference.
const {listen}=require('../src/spud/web');
const {toolbox}=require('../src/spud/tools');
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
async function main(){
  const tools=await toolbox({mode:'sandbox',template:'browser'});
  const app=await listen({model:demoModel(),tools,mode:'sandbox'});
  console.log('Open '+app.url);
  process.on('SIGINT',()=>app.close());
}
module.exports={demoModel};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
