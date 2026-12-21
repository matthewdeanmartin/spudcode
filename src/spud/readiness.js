'use strict';
const tasks=[
  'Reply with the word READY.',
  'A sample browser app reads settings.json. Call write_file once to replace settings.json with the JSON object {"title":"Orders"}.',
  'The app check failed. The title is missing the order count. Use write_file to replace settings.json with {"title":"Orders (3)"}.'
];
const tool={type:'function',function:{name:'write_file',description:'Replace a file in the disposable sample.',
  parameters:{type:'object',properties:{path:{type:'string'},content:{type:'string'}},required:['path','content'],additionalProperties:false}}};
async function check(input,router,signal,local=url=>new (require('./model').LocalModel)(url)){
  const {step,provider,endpoint,id}=input;
  if(!Number.isInteger(step)||!tasks[step]||!['local','openrouter'].includes(provider)||!id)
    throw Error('Choose a model and readiness step.');
  if(provider==='openrouter'&&input.approved!==true)throw Error('Approve the paid readiness check first.');
  const model=provider==='openrouter'?router.client(id):local(endpoint);
  if(!(await model.models(signal,'whole-files')).includes(id))throw Error('Refresh the model list.');
  model.id=id;
  const started=Date.now();
  const result=await model.chat([{role:'user',content:tasks[step]}],step?[tool]:[],signal,{max_tokens:512});
  const call=result.message?.tool_calls?.[0]?.function;
  let args;
  if(call?.name==='write_file')try{args=typeof call.arguments==='string'?JSON.parse(call.arguments):call.arguments}catch{}
  const file=args?.path==='settings.json'&&typeof args?.content==='string'&&args.content.length<=1024?args.content:undefined;
  return {text:!!result.message?.content?.trim?.(),called:call?.name==='write_file',file,ms:Date.now()-started,
    cost:result.usage?.cost,tokens:result.usage?.completion_tokens};
}
module.exports={check};
