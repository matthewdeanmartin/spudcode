'use strict';
// Ten-site comparison in bench/results/small-web.csv. Keep discovery order intact.
const picks=[
  {id:'qwen/qwen4-35b-a3b',label:'Qwen4 35B-A3B',reason:'10/10 websites passed'},
  {id:'mistralai/mistral-5-nano',label:'Mistral 5 Nano',reason:'9/10 passed, lowest cost per pass of these two'}
];
module.exports=ids=>picks.filter(p=>ids.includes(p.id));
