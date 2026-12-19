'use strict';
const suites={functions:require('./functions'),sites:require('./sites')};
// The installed picker only needs IDs and labels. Keep cases server-side.
const catalog=Object.entries(suites).flatMap(([suite,tasks])=>tasks.map(task=>({
  id:'office-'+task.id,task:'office-'+suite,target:suite==='sites'?'site':'web',
  title:'Level '+task.level+' · '+task.id.replaceAll('-',' ')
})));
const byId=new Map(Object.values(suites).flat().map(task=>['office-'+task.id,task]));
module.exports={suites,catalog,find:id=>byId.get(id)};
