'use strict';
const fs=require('node:fs'),path=require('node:path');
const dest=path.resolve(__dirname,'../spec/web-migration.json');
function inventory(){
  const out={};
  function add(group,ids,route){
    for(const id of ids){
      const key=group+'/'+id;
      if(!id||out[key])throw Error('Missing or duplicate migration ID '+key);
      out[key]=typeof route==='string'?route:route(id);
    }
  }
  const ids=rows=>rows.map(x=>x.id);
  const ports={'python-cli':'applet-python','applet-docker':'applet-python',browser:'applet-modular',
    flask:'applet-python',hono:'applet-web',sinatra:'applet-web',sqlite:'applet-data'};
  const archive=['bash','powershell','applet-wasm','docker','wasm','job'];
  add('project',ids(require('../src/spud/project-types').list('sandbox')),id=>
    archive.includes(id)?'archive:retired runtime':ports[id]?'port:'+ports[id]:'projects?create=1');
  add('applet',ids(require('../ui/applets').catalog),id=>id==='meeting-docker'?'port:meeting-python':
    id==='meeting-wasm'?'archive:WAT compiler':'bench/new?app='+id);
  add('office',ids(require('../bench/office/web/catalog').catalog),id=>'bench/new?app='+id);
  add('original-office',ids(require('../bench/office/tasks.json')),id=>'bench/new?app=office-original-'+id);
  add('gallery',ids(require('../bench/office/web/gallery').items),id=>'gallery/'+id);
  add('demo',ids(require('./demos/stories.cjs')),id=>archive.includes(id)?'archive:retired runtime':'help');
  add('skill',fs.readdirSync(path.resolve(__dirname,'../skills')).filter(x=>x.startsWith('spud-')).sort(),id=>
    archive.includes(id.slice(5))?'archive:host shell':'help');
  add('format',Object.keys(require('../src/spud/schema')).sort(),'projects');
  add('legacy',['dating','password','reader','kiosk'],id=>'port:'+id+'-web');
  add('legacy',['hunt','shells'],'archive:host shell');
  add('legacy',['lotto'],'bench/new?app=lottery-web');
  return out;
}
if(require.main===module)fs.writeFileSync(dest,JSON.stringify({...JSON.parse(fs.existsSync(dest)?fs.readFileSync(dest):'{}'),...inventory()},null,2)+'\n');
module.exports=inventory;
