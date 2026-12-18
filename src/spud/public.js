'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
function about(demo=false){
  const notices={SpudCode:'LICENSE',SmallCode:'LICENSE.smallcode',Vue:'ui/vendor/LICENSE.vue',
    'Material Icons':'ui/vendor/uswds/MATERIAL-LICENSE.txt',USWDS:'ui/vendor/uswds/LICENSE.md','SIL Open Font License':'ui/vendor/uswds/OFL.txt'};
  if(!demo)notices['smol-toml']='ui/vendor/LICENSE.smol-toml';
  let hash='unversioned';
  try{
    const sha=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim();
    if(/^[a-f0-9]{40}$/.test(sha))hash=sha;
  }catch{}
  return {hash,licenses:Object.fromEntries(Object.entries(notices).map(([k,p])=>[k,fs.readFileSync(path.join(root,p),'utf8')]))};
}
module.exports={about};
