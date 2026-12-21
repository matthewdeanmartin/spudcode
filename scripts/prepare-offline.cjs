'use strict';
// Create a fresh folder from a committed tree. Never copy a working directory.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const runtime=require('../src/spud/local-runtime');
const discovery=require('../src/spud/discovery');
const {hash,manifest}=require('./portable.cjs');
const repo=path.resolve(__dirname,'..');
const run=(command,args,cwd)=>execFileSync(command,args,{cwd,windowsHide:true,stdio:'inherit'});
async function prepare(args){
  const {values}=require('node:util').parseArgs({args,options:{model:{type:'string'},llama:{type:'boolean'},node:{type:'boolean'}}});
  const model=require('../src/spud/local-models.json').find(m=>m.id===values.model);
  if(values.model&&!model)throw Error('Choose a catalog model ID from src/spud/local-models.json.');
  const rev=execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8',windowsHide:true}).trim();
  const parent=path.join(repo,'dist');
  fs.mkdirSync(parent,{recursive:true});
  const dest=fs.mkdtempSync(path.join(parent,'SpudCode-'+process.platform+'-'+process.arch+'-'));
  console.log('Preparing '+rev.slice(0,10)+' in '+dest);
  const archive=path.join(dest,'app.tar');
  run('git',['archive','--format=tar','--output',archive,rev,'--','LICENSE','LICENSE.smallcode','NOTICE.md','README.md',
    'scripts','src','package.json','package-lock.json','ui','bench','docs','templates','skills','operator-skills','.agents/skills','profiles','llms.txt','knowledge','Start SpudCode.cmd','Start SpudCode.command'],repo);
  run('tar',['-xf',archive],dest);fs.unlinkSync(archive);
  if(!process.env.npm_execpath)throw Error('Use npm run prepare:offline.');
  run(process.execPath,[process.env.npm_execpath,'ci','--include=dev','--include=optional','--no-bin-links','--ignore-scripts','--no-audit','--no-fund'],dest);
  if(values.node){
    const license=await fetch('https://raw.githubusercontent.com/nodejs/node/'+process.version+'/LICENSE');
    if(!license.ok)throw Error('Could not retrieve the Node license. Retry with an official Node release.');
    fs.writeFileSync(path.join(dest,'NODE-LICENSE.txt'),await license.text());
    fs.copyFileSync(process.execPath,path.join(dest,process.platform==='win32'?'node.exe':'node'));
  }
  if(values.llama||model){
    const installed=path.join(discovery.root,'runtime',runtime.build,'release.archive');
    await runtime.install(AbortSignal.timeout(300000),()=>{},dest,fetch,fs.existsSync(installed)?installed:undefined);
  }
  if(model){
    const dir=path.join(dest,'weights');
    fs.mkdirSync(dir);
    for(const part of model.files){
      const src=path.join(discovery.root,'models',model.id,model.revision,part.file);
      const file=path.join(dir,part.file);
      if(fs.existsSync(src))fs.copyFileSync(src,file);
      else run('hf',['download',model.repo,part.file,'--revision',model.revision,'--local-dir',dir],dest);
      if(fs.statSync(file).size!==part.size||await hash(file)!==part.sha256)throw Error('Model verification failed.');
    }
    // Exclude Hugging Face download metadata.
    fs.rmSync(path.join(dir,'.cache'),{recursive:true,force:true});
  }
  const meta={version:1,rev,platform:process.platform,arch:process.arch,node:process.version,model:model?.id,gguf:model?.files[0].file,
    llama:!!(values.llama||model)};
  fs.writeFileSync(path.join(dest,'portable.json'),JSON.stringify(meta,null,2));
  const index=path.join(dest,'SHA256SUMS.json');
  fs.writeFileSync(index,JSON.stringify(await manifest(dest),null,1));
  console.log('Ready. Copy the whole folder to the matching system. Keep this SHA-256 separately for SHA256SUMS.json:',await hash(index));
  return dest;
}
if(require.main===module)prepare(process.argv.slice(2)).catch(e=>{console.error('Transfer incomplete. '+e.message);process.exitCode=1});
module.exports={prepare};
