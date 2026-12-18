'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {about}=require('../src/spud/public');
const {catalog,filesFor}=require('../src/spud/catalog');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,'ui',name));
const integrity=b=>'sha384-'+crypto.createHash('sha384').update(b).digest('base64');
function build(dest){
  const data={about:about(true),durations:require('./demos/durations.json'),templates:catalog.map(t=>({...t,files:filesFor(t.id)})),runs:require('../ui/runs.json').concat(require('../ui/template-runs.json'),require('../ui/skill-runs.json'),require('../ui/tdd-runs.json'),require('../ui/suite-runs.json'),require('../ui/bonsai-runs.json'))};
  data.hunt=[...require('../bench/results/spud-s58-hunt.json').map(r=>({...r,studyTag:'Sprint 58',order:58})),
    ...require('../bench/results/spud-s53-hunt.json').map(r=>({...r,studyTag:'Sprint 53',order:53}))];
  data.shells=require('../bench/results/spud-s51-shells.json');
  data.analytics=require('../src/spud/metrics').published(data.runs);
  const output={
    'vue.js':read('vendor/vue.js'),
    'data.js':'window.datasetSpud='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n',
    'viewer.css':read('viewer.css'),
    'style.css':read('style.css'),
    'components.css':read('vendor/uswds/components.css').toString().replaceAll('url(/','url(')
  };
  for(const font of ['sourcesanspro-regular-webfont','sourcesanspro-bold-webfont','Latin-Merriweather-Bold'])
    output[font+'.woff2']=read('vendor/uswds/'+font+'.woff2');
  output['session.js']=require('./browser-session.cjs')();
  const scripts=['vue','data','demo','milestones','routes','shell','help','projects','files','bench','tool-report','milestone-report','analytics','replay','viewer','session','eliza','app','front'].map(n=>n+'.js');
  for(const f of scripts)output[f]??=read(f);
  const csp="default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  output['index.html']=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer"><title>SpudCode · Interactive demo</title>
${['components.css','style.css','viewer.css'].map(f=>'<link rel="stylesheet" href="./'+f+'" integrity="'+integrity(output[f])+'">').join('\n')}
${scripts.map(f=>'<script defer src="./'+f+'" integrity="'+integrity(output[f])+'"></script>').join('\n')}
</head><body><div id="app"></div></body></html>`;
  output['SHA256SUMS']=Object.entries(output).map(([name,b])=>crypto.createHash('sha256').update(b).digest('hex')+'  '+name).join('\n')+'\n';
  fs.mkdirSync(dest,{recursive:true});
  if(fs.lstatSync(dest).isSymbolicLink()||fs.readdirSync(dest,{withFileTypes:true}).some(f=>!f.isFile()||!Object.hasOwn(output,f.name)))
    throw Error('Unexpected files in Pages output directory');
  for(const [name,b] of Object.entries(output)){
    const target=path.join(dest,name);
    if(fs.existsSync(target)&&fs.lstatSync(target).nlink!==1)throw Error('Unexpected link in output');
    fs.writeFileSync(target,b);
  }
  return output;
}
function preview(port=4187){
  const assets=build(path.join(root,'dist/pages'));
  return require('node:http').createServer((req,res)=>{
    const name=req.url==='/spudcode/'?'index.html':req.url.slice('/spudcode/'.length);
    if(/^\/spudcode\/docs\/media\/[a-z0-9-]+\.(png|webm)$/.test(req.url)){
      const file=path.join(root,'docs/public/media',path.basename(name));
      if(fs.existsSync(file)){
        res.setHeader('Content-Type',name.endsWith('.png')?'image/png':'video/webm');
        return fs.createReadStream(file).pipe(res);
      }
    }
    if(!req.url.startsWith('/spudcode/')||!Object.hasOwn(assets,name))return res.writeHead(404).end();
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2'})[path.extname(name)]||'text/plain');
    res.end(assets[name]);
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/spudcode/'));
}
module.exports={build,preview};
if(require.main===module){
  if(process.argv.includes('--serve'))preview();
  else console.log('Built',Object.keys(build(path.join(root,'dist/pages'))).length,'public files');
}
