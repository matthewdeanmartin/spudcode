'use strict';
const suites={classics:require('./classics'),functions:require('./functions'),sites:require('./sites'),data:require('./data')};
// The installed picker only needs IDs and labels. Keep cases server-side.
const catalog=Object.entries(suites).flatMap(([suite,tasks])=>tasks.map(task=>({
  id:'office-'+task.id,task:'office-'+suite,target:['classics','functions'].includes(suite)?'web':'site',...(task.data?{sample:task.sample,brief:task.prompt}:{}),
  title:'Level '+task.level+' · '+(task.title||task.id.replaceAll('-',' '))
})));
const byId=new Map(Object.values(suites).flat().map(task=>['office-'+task.id,task]));
module.exports={suites,catalog,find:id=>byId.get(id)};
