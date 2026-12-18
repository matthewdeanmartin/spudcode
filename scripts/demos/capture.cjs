'use strict';
// Explicit paid operation. Keep only the requested tool arguments for review.
const {Router}=require('../../src/spud/router');
const applets=require('../../ui/applets');
const fs=require('node:fs');
const model='ibm-granite/granite-4.2-8b';
const prompt='Build a tip calculator. Show the 20% tip on a $50 bill. Update it live when I change the bill.';
async function capture(){
  const client=new Router().client(model);
  const tools=applets.toolbox(applets.create('website','site')).schemas.filter(t=>t.function.name==='write_file');
  const response=await client.chat([
    {role:'system',content:'Call write_file once with path index.html and a complete standalone HTML document including inline CSS and JS. Use a compact colorful card on a light background, one labeled number input with id bill, a large output element showing the tip in dollars to two decimals, and no external dependencies. Use an input event. Do not add a submit button.'},
    {role:'user',content:prompt}
  ],tools,AbortSignal.timeout(90000));
  const call=response.message.tool_calls?.[0]?.function;
  if(call?.name!=='write_file')throw Error('Expected a file write');
  const {path,content}=JSON.parse(call.arguments);
  if(path!=='index.html'||typeof content!=='string'||content.length>65536)throw Error('Unexpected output');
  fs.writeFileSync('granite.review.json',JSON.stringify({model,prompt,path,content},null,2)+'\n',{flag:'wx'});
  console.log('Review granite.review.json before replacing scripts/demos/granite.json. Cost in USD',response.usage?.cost);
}
if(process.argv[2]!=='granite-tip'||fs.existsSync('granite.review.json'))throw Error('Specify granite-tip and move any previous review file first.');
capture().catch(e=>{console.error(e.message);process.exitCode=1});
