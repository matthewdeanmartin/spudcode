'use strict';
// Legacy public examples are distinct from the five hidden input/output pairs.
const tasks=require('../tasks.json').map(({id,level,title,prompt,example,hidden})=>({
  id:'original-'+id,level,title,prompt,cases:[example,...hidden]
}));
tasks.push({id:'local-service',level:2,title:'Read a local record',
  prompt:'Handle one simulated request. The input contains method, path and records. For GET /items/KEY return [200,value] if KEY is an own key of records, or [404,null] otherwise. Treat every other path as missing. Return [405,null] for any method other than GET. Do not make a network request.',
  cases:['a','b','c','d','e','f','g','h','i'].map((key,i)=>{
    const records={a:1,b:null,c:0,d:false};
    const path=i===6?'/other':'/items/'+key,method=i>6?'POST':'GET';
    return [{path,method,records},method!=='GET'?[405,null]:i<4?[200,records[key]]:[404,null]];
  })});
tasks.push({id:'virtual-files',level:1,title:'Read a virtual file',
  prompt:'Input contains a files object and a list of paths. Return an array with each requested file’s text in order. Use null for a missing path. Preserve duplicates and empty strings. Read only the files object.',
  cases:[['a'],['b'],['x'],['a','a'],[],['sub/c'],['sub/c','a'],['b','x'],['x','b','x']].map(paths=>{
    const files={a:'Sample',b:'','sub/c':'Unicode ✓'};
    return [{files,paths},paths.map(p=>files[p]??null)];
  })});
module.exports=tasks;
