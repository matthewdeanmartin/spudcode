'use strict';
// Bootstrap with Node built-ins only. A full install also satisfies the small launcher.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');
function plan(dir,full){
  const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
  const pkg=read('package.json'),lock=read('package-lock.json').packages;
  let local={};
  try{local=read('node_modules/.package-lock.json').packages||{}}catch{}
  const exists=file=>fs.existsSync(path.join(dir,file));
  const extras=Object.keys(pkg.devDependencies);
  // Keep developer tools installed across a pull even when starting in lean mode.
  full=full||extras.some(name=>exists('node_modules/'+name+'/package.json'));
  const missing=[];
  for(const [key,spec] of Object.entries(lock)){
    if(!key||!full&&spec.dev)continue;
    // Only esbuild's native binary for this computer is required.
    if(spec.optional&&key!=='node_modules/@esbuild/'+process.platform+'-'+process.arch)continue;
    if(local[key]?.integrity!==spec.integrity||local[key]?.version!==spec.version||!exists(key+'/package.json'))missing.push(key);
  }
  for(const group of ['dependencies','devDependencies']){
    if(!require('node:util').isDeepStrictEqual(pkg[group],lock[''][group]))throw Error('package.json and package-lock.json disagree. Check that both came from the same checkout.');
  }
  return {full,missing};
}
function ensure(full=false){
  const install=plan(root,full);
  if(!install.missing.length)return;
  const args=['ci','--ignore-scripts','--no-audit','--no-fund','--include=optional',install.full?'--include=dev':'--omit=dev'];
  console.log('Preparing '+(install.full?'full':'minimal')+' web dependencies…');
  const npm=process.env.npm_execpath;
  const result=spawnSync(npm?process.execPath:'npm',npm?[npm,...args]:args,{
    cwd:root,stdio:'inherit',windowsHide:true,shell:!npm&&process.platform==='win32'
  });
  if(result.status!==0||plan(root,install.full).missing.length)throw Error('Dependency setup failed. Check the npm registry or proxy and retry with npm '+args.join(' ')+'.');
}
if(require.main===module){
  try{ensure(true)}catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={ensure,plan};
