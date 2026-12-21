import fs from 'node:fs';
import path from 'node:path';
import assets from '../../src/spud/ui-assets.js';

// Keep model data, recordings and server code out of the static site.
const dir=path.resolve(import.meta.dirname,'../.assets');
fs.mkdirSync(dir,{recursive:true});
const targets=new Map();
const ui=path.resolve(import.meta.dirname,'../../ui');
function stage(name,source,transform){
  const target=path.join(dir,name);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  const copy=()=>transform?fs.writeFileSync(target,transform(fs.readFileSync(source,'utf8'))):fs.copyFileSync(source,target);
  if(!targets.has(source))targets.set(source,[]);
  targets.get(source).push(copy);
  copy();
}
for(const [name,[source]] of assets)stage(path.basename(name),path.join(ui,source));
stage('vue.js',path.join(ui,'vendor/vue.js'));
stage('product-fixture.html',path.join(ui,'product.html'));
for(const name of ['product.css','spud.svg','legacy-links.js'])stage(name,path.join(ui,name));
// Use the real entry points. Only the network boundary and demo data are fixtures.
const fixture=html=>html.replace('<head>','<head><script src="/data-fixture.js"></script>')
  .replace('<script defer src="/session.js"></script>','').replace('<script src="/session.js" defer></script>','');
for(const name of ['index','start','studio','choose']){
  const file=path.join(ui,name+'.html');
  stage(name+'-fixture.html',file,fixture);
  for(const [,asset] of fixture(fs.readFileSync(file,'utf8')).matchAll(/(?:href|src)="\/([\w.-]+\.(?:js|css))"/g)){
    if(asset!=='data-fixture.js'&&asset!=='vue.js'&&!assets.has('/'+asset))stage(asset,path.join(ui,asset));
  }
}
for(const name of ['front.js','eliza.js'])stage(name,path.join(ui,name));
for(const name of ['tip.png','tip.webm','compare.png','continue.png','python.png'])
  stage('docs/media/'+name,path.resolve(ui,'../docs/public/media',name));
stage('durations.js',path.resolve(ui,'../scripts/demos/durations.json'),s=>'window.tourDurations='+s);
stage('demo-fixture.html',path.join(ui,'index.html'),html=>fixture(html)
  .replace('<head>','<head><script src="/durations.js"></script>')
  .replace('</head>','<script defer src="/eliza.js"></script><script defer src="/front.js"></script></head>'));
stage('component.html',path.join(ui,'index.html'),html=>fixture(html).replace('id="app"','id="canvas"')
  .replace('</head>','<script defer src="/mount-fixture.js"></script></head>'));
for(const name of ['data-fixture.js','mount-fixture.js','sample-site.html'])stage(name,path.resolve(import.meta.dirname,'../fixtures',name));
export default {
  framework:'@storybook/html-vite',
  addons:['@storybook/addon-a11y'],
  stories:['../stories/*.stories.js'],
  staticDirs:['../.assets'],
  viteFinal(config){
    config.plugins.push({
      name:'spudcode-ui',
      configureServer(server){
        server.watcher.add([...targets.keys()]);
        server.watcher.on('change',name=>{
          const source=path.resolve(name);
          if(!targets.has(source))return;
          for(const copy of targets.get(source))copy();
          server.ws.send({type:'full-reload'});
        });
      }
    });
    return config;
  },
  core:{disableTelemetry:true}
};
