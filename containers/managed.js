'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFile,execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {workerArgs}=require('./run');
const {resolve,brief}=require('../src/managed/profiles');

const dir=path.join(__dirname,'managed');
const locks=path.resolve(__dirname,'../.smallcode/benchmarks/images');
const versions={python:'3.11.2',javascript:'22.24.0',sqlite:'3.40.1',ruby:'3.1.2',bash:'5.2',powershell:'7.4.19'};
function recipe(image) {
  const hash=createHash('sha256');
  if (image!=='core') hash.update(pinned('core'));
  const extra=image==='core'?['inspect_source.py','public_checks.py','conftest.py']:[];
  for (const file of [image+'.Dockerfile',image==='web'?'web.cjs':'runner.cjs',...extra])
    hash.update(fs.readFileSync(path.join(dir,file),'utf8').replace(/\r\n/g,'\n'));
  return hash.digest('hex');
}
function lockFile(image) {return path.join(locks,image+'-'+recipe(image)+'.json');}
function build(image) {
  if (!['core','automation','web'].includes(image)) throw new Error('Invalid image');
  if (image!=='core') execFileSync('docker',['tag',pinned('core'),'spudcode-core:local']);
  fs.mkdirSync(locks,{recursive:true});
  const tag='spudcode-'+image+':local';
  const expected=recipe(image);
  execFileSync('docker',['build','--platform','linux/amd64','-f',path.join(dir,image+'.Dockerfile'),'-t',tag,dir],{stdio:'inherit'});
  if (recipe(image)!==expected) throw new Error('Recipe changed during build');
  const id=execFileSync('docker',['image','inspect','--format','{{.Id}}',tag],{encoding:'utf8'}).trim();
  fs.writeFileSync(lockFile(image),JSON.stringify({id,recipe:recipe(image)}));
}
function pinned(image) {
  const file=lockFile(image);
  if (!fs.existsSync(file)) throw new Error('Missing image lock. Build '+image+' first.');
  const lock=JSON.parse(fs.readFileSync(file,'utf8'));
  if (!/^sha256:[a-f0-9]{64}$/.test(lock.id) || lock.recipe!==recipe(image)) throw new Error('Invalid lock');
  return lock.id;
}
async function invoke(id,input,signal) {
  const args=[...workerArgs('play').slice(0,-2),id];
  const start=performance.now();
  let child;
  const pending=new Promise((ok,fail)=>{
    child=execFile('docker',args,{signal,timeout:50000,windowsHide:true,maxBuffer:2097152},(err,out,stderr)=>{
      if (err) return fail(new Error('Worker failed: '+(stderr?.slice(-1400)||err.message),{cause:err}));
      try {ok(JSON.parse(out));} catch {fail(new Error('Invalid worker output'));}
    });
  });
  child.stdin.on('error',()=>{});
  child.stdin.end(JSON.stringify(input));
  return {...await pending,wallMs:Math.round(performance.now()-start)};
}

async function prepare(text,requested) {
  const p=resolve(text,requested);
  const id=pinned(p.image);
  const metrics=[];
  async function execute(job,signal) {
    const {result,...stats}=await invoke(job.shell==='powershell'&&p.image!=='automation'?pinned('automation'):id,{...job,filename:p.entry,profile:p.profile},signal);
    metrics.push({phase:job.probe?'setup':job.inspect?'inspect':job.compile?'public':'hidden',...stats});
    return result;
  }
  const {version}=await execute({probe:true});
  if (versions[p.profile]!==version) throw new Error('Unexpected runtime '+version);
  return {profile:p,id,brief:brief(p,version),metrics,execute};
}
function web(job,signal) {
  if (job.html===undefined && (typeof job.source!=='string' || !/^\/[\w/-]*$/.test(job.route)))
    throw new Error('Expected a local Worker route');
  return invoke(pinned('web'),job,signal);
}
module.exports={build,prepare,pinned,web};
if (require.main===module) {
  const [command,arg]=process.argv.slice(2);
  if (command==='build') build(arg);
  else if (command==='check') prepare(fs.readFileSync(arg,'utf8')).then(r=>console.log(JSON.stringify(r,null,2)));
  else if (command==='verify') {
    const [file,fixtures]=process.argv.slice(4);
    const source=fs.readFileSync(file,'utf8');
    const cases=require('smol-toml').parse(fs.readFileSync(fixtures,'utf8'));
    prepare(fs.readFileSync(arg,'utf8')).then(async env=>{
      const report=await require('../src/managed/checks').verify(env,source,cases);
      console.log(JSON.stringify(report,null,2));
      if (!report.passed) process.exitCode=1;
    });
  } else throw new Error('Expected build IMAGE, check MANIFEST or verify MANIFEST SOURCE FIXTURES');
}
