'use strict';
// Only publish reviewed guides. Never traverse a user's skill directories or project library.
const fs=require('node:fs');
const path=require('node:path');
const {handbook,help}=require('../ui/routes');
const {catalog}=require('../src/spud/catalog');
const {micro,names}=require('../src/spud/skills');
const contributors=['spudcode-core','spudcode-templates','spudcode-challenges','spudcode-providers','spudcode-release','spudcode-uswds','get-models'];
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8').replaceAll('\r\n','\n').trim()+'\n';

// Render the same production quick-help tree as the HTML edition, without requiring Vue.
function markdown(tag,props,children){
  const value=children??props;
  const text=Array.isArray(value)?value.join(''):value;
  switch(tag){
    case 'h2':return '## '+text+'\n\n';
    case 'strong':return '**'+text+'**';
    case 'dt':return '- **'+text+'** — ';
    case 'dd':return text+'\n';
    case 'span':return props.class==='helpEdge'?'\n'+text+'\n\n':' '+text+'\n';
    case 'figcaption':return '**'+text+'**\n\n';
    case 'p':case 'dl':case 'figure':return text+'\n\n';
    case 'section':return '**Proposed** — '+children[1];
    case 'div':return props.class==='helpNode'?'- '+text:text;
    default:throw Error('Missing help renderer for '+tag);
  }
}
const {chapters,glossary,definitions}=require('../ui/help')(markdown,(_,label)=>'**'+label+'**',false);
function article(id){
  let text=read('docs/'+id+'.md');
  if(id.startsWith('help-')){
    const topic=id.slice(5);
    if(!Object.hasOwn(help,topic))throw Error('Unknown help topic '+topic);
    const body=topic==='glossary'?definitions(glossary):chapters[topic]().join('');
    text=text.replace('<!-- quick-help -->',()=>body.trim());
  }
  if(id==='tour')text=text.replace(/^<!--.*-->\s*/,'').replace(/^<\/?(?:TourList|div|CliCast)\b.*$/gm,'')
    .replace(/<a href="\.\/public\/media\/([^"]+)" download>([^<]+)<\/a>/g,'[$2](./media/$1)')
    .replace(/\n{3,}/g,'\n\n');
  return text;
}
function generate(publicSite=false){
  const files={},version=require('../package.json').version;
  const inventory={
    schemaVersion:1,version,scope:'Release inventory. Check the live session for enabled tools and models.',
    modes:['browser','conversation'],
    browserProjects:require('../src/spud/project-types').list('browser').filter(p=>p.env==='browser'&&p.target!=='wasm').map(({id,title,target,task})=>({id,title,target,task})),
    dataChallenges:require('../bench/office/web/data').map(({id,title})=>({id:'office-'+id,title})),
    templates:catalog.map(({id,title,stack,required})=>({id,title,stack,required})),
    applets:require('../ui/applets').catalog.filter(a=>!['docker','wasm'].includes(a.target)).map(({id,task,target})=>({id,task,target})),
    skills:{operator:'spudcode-operator',contributors,callable:names,micro,template:catalog.map(t=>'spud-'+t.id)}
  };
  files['spudcode-capabilities.json']=JSON.stringify(inventory,null,2)+'\n';
  const index=['# SpudCode '+version,'',
    '> Local coding workspace. Choose the guide for your role. Live session schemas determine tool access.','','## Start here','',
    '- [Choose an agent guide](docs/agents/overview.md)','- [Operate a user installation](operator-skills/spudcode-operator/SKILL.md)',
    '- [Work inside a session](docs/agents/runtime.md)','- [Release capabilities](spudcode-capabilities.json)',
    '- [Complete handbook](llms-full.txt)'];
  const full=['# SpudCode '+version+' handbook'];
  for(const [group,pages] of Object.entries({Handbook:{index:'Contents'},...handbook})){
    index.push('','## '+group,'');
    for(const [id,label] of Object.entries(pages)){
      const file='docs/'+id+'.md';
      files[file]=article(id);
      index.push('- ['+label+']('+file+')');
      const body=files[file].replace(/\]\(((?:\.\.?\/)*[\w-][\w./-]*\.md(?:#[^)]*)?|\.\/media\/[^)]+)\)/g,
        (_,target)=>']('+path.posix.join(path.posix.dirname(file),target)+')');
      full.push('Source: '+file+'\n\n'+body.trim());
    }
  }
  files['llms-full.txt']=full.join('\n\n---\n\n')+'\n';
  files['operator-skills/spudcode-operator/SKILL.md']=read('operator-skills/spudcode-operator/SKILL.md');
  for(const [label,dir,ids] of [
    ['Contributor skills','.agents/skills',contributors],
    ['Callable micro skills','skills',micro.map(name=>'spud-'+name)],
    ['Template guidance','skills',inventory.skills.template]
  ]){
    index.push('','## '+label,'');
    for(const id of ids){
      const file=dir+'/'+id+'/SKILL.md';
      // Pages artifact uploads may omit hidden directories.
      const published=publicSite?file.replace(/^\.agents\/skills\//,'contributor-skills/'):file;
      files[published]=read(file);
      index.push('- ['+id+']('+published+')');
    }
  }
  files['llms.txt']=index.join('\n')+'\n';
  return files;
}
// File-only agents can follow checkout links before starting any server.
function checkoutIndex(index){
  return index.split('\n').filter(line=>!line.includes('](docs/help-')).map(line=>{
    if(line.endsWith('](spudcode-capabilities.json)'))return '- Release capabilities — `node scripts/handbook.cjs --read spudcode-capabilities.json`';
    if(line.endsWith('](llms-full.txt)'))return '- Complete handbook including quick help — `node scripts/handbook.cjs --read llms-full.txt`';
    return line;
  }).join('\n');
}
module.exports={generate,checkoutIndex};
