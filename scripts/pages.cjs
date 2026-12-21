'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {about}=require('../src/spud/public');
const {catalog,filesFor}=require('../src/spud/catalog');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,'ui',name));
const integrity=b=>'sha384-'+crypto.createHash('sha384').update(b).digest('base64');
// Only reviewed public examples. Never resolve filenames from runs, imports or a project.
function results(runs){
  const source=require('./demos/kiosk.json');
  const run=runs.find(r=>r.id===source.id);
  if(run?.model!==source.model||run.elapsedMs!==source.elapsedMs)throw Error('Kiosk replay mismatch');
  // Bundle the two modules for an opaque frame. Keep data ephemeral and render visitor input as text.
  const script=`const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
    const plain=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    ${source.store.replace('export function','function')}
    ${source.app.replace("import { createStore } from './store.mjs';",'').replace('window.localStorage','storage')
      .replaceAll(/\$\{(post\.title|post\.body|comment\.name|comment\.text)\}/g,(_,field)=>'$'+'{plain('+field+')}')}`.replaceAll('\r\n','\n');
  const policy="default-src 'none'; script-src '"+integrity(script)+"'; form-action 'none'; base-uri 'none'";
  const html=source.html.replace('<head>','<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    .replace('<script type="module" src="app.mjs"></script>',()=>'<script type="module">'+script+'</script>');
  const shot=id=>'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'demos',id+'.png')).toString('base64');
  return {
    [source.id]:{site:'data:text/html;base64,'+Buffer.from(html).toString('base64'),scriptHash:integrity(script)},
    'kiosk-10':{image:shot('kiosk-10'),alt:'Kiosk Blog with a title field, a body field and a Publish Post button.'},
    'baseline-0':{image:shot('baseline-0'),alt:'The original page rendered a blank white screen.'},
    'dating-24':{input:'1 2 0 0 0\n0 0\n8 0\n0 8',output:'0.000\n2.197\n4.394\nBEST 4.394'}
  };
}
function build(dest){
  const data={about:about(true),durations:require('./demos/durations.json'),templates:catalog.map(t=>({...t,files:filesFor(t.id)})),runs:require('../ui/runs.json').concat(require('../ui/template-runs.json'),require('../ui/skill-runs.json'),require('../ui/tdd-runs.json'),require('../ui/suite-runs.json'),require('../ui/bonsai-runs.json'))};
  data.hunt=[...require('../bench/results/spud-s58-hunt.json').map(r=>({...r,studyTag:'Sprint 58',order:58})),
    ...require('../bench/results/spud-s53-hunt.json').map(r=>({...r,studyTag:'Sprint 53',order:53}))];
  data.shells=require('../bench/results/spud-s51-shells.json');
  data.analytics=require('../src/spud/metrics').published(data.runs);
  data.results=results(data.runs);
  const output={
    'vue.js':read('vendor/vue.js'),
    'data.js':'window.datasetSpud='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n',
    'viewer.css':read('viewer.css'),
    'style.css':read('style.css')
  };
  for(const [url,[file]] of require('../src/spud/ui-assets')){
    const bytes=read(file);
    output[url.slice(1)]=url==='/components.css'?bytes.toString().replaceAll('url(/','url('):bytes;
  }
  output['session.js']=require('./browser-session.cjs')();
  const scripts=['vue','data','demo','milestones','routes','components','shell','help','projects','files','bench','tool-report','milestone-report','analytics','replay','viewer','session','eliza','app','front'].map(n=>n+'.js');
  for(const f of scripts)output[f]??=read(f);
  const csp="default-src 'self'; script-src 'self' '"+data.results['baseline-8'].scriptHash+"'; img-src 'self' data:; frame-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  output['index.html']=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer"><title>SpudCode · Interactive demo</title>
<meta name="description" content="Replay real AI coding sessions, try the generated blog and practice reviewing files with Eliza. No account or installation required.">
<link rel="canonical" href="https://matthewdeanmartin.github.io/spudcode/demo.html">
${['tokens.css','components.css','style.css','viewer.css'].map(f=>'<link rel="stylesheet" href="./'+f+'" integrity="'+integrity(output[f])+'">').join('\n')}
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
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml'})[path.extname(name)]||'text/plain');
    res.end(assets[name]);
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/spudcode/'));
}
module.exports={build,preview};
if(require.main===module){
  if(process.argv.includes('--serve'))preview();
  else console.log('Built',Object.keys(build(path.join(root,'dist/pages'))).length,'public files');
}
