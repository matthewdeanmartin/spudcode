'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
async function hash(file){
  const h=crypto.createHash('sha256');
  for await(const part of fs.createReadStream(file))h.update(part);
  return h.digest('hex');
}
async function manifest(dir){
  const index={};
  async function visit(folder){
    for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
      const file=path.join(folder,entry.name),name=path.relative(dir,file).split(path.sep).join('/');
      if(entry.isDirectory())await visit(file);
      else if(entry.isSymbolicLink()){
        if(!fs.realpathSync(file).startsWith(fs.realpathSync(dir)+path.sep))throw Error('External package link '+name);
        index[name]='link:'+fs.readlinkSync(file);
      }else if(entry.isFile()&&name!=='SHA256SUMS.json'){
        if(/(^|\/)(\.env(?:\..*)?|\.npmrc|\.smallcode|\.spudcode|\.git)(\/|$)/i.test(name))throw Error('Private configuration in transfer: '+name);
        index[name]=await hash(file);
      }
    }
  }
  await visit(dir);return index;
}
async function verify(dir){
  const meta=JSON.parse(fs.readFileSync(path.join(dir,'portable.json')));
  if(meta.platform!==process.platform||meta.arch!==process.arch)throw Error('This package was prepared for another platform.');
  const index=path.join(dir,'SHA256SUMS.json');
  console.log('Manifest SHA-256',await hash(index));
  const expected=JSON.parse(fs.readFileSync(index,'utf8')),actual=await manifest(dir);
  for(const name of new Set([...Object.keys(expected),...Object.keys(actual)]))
    if(expected[name]!==actual[name])throw Error('Transfer differs at '+name+'. Restore the clean copy.');
  if(require('./web-deps.cjs').plan(dir,true).missing.length)throw Error('Incomplete dependency transfer.');
  console.log('Verified '+Object.keys(actual).length+' files from '+meta.rev.slice(0,10)+'.');
  return meta;
}
async function start(){
  const meta=await verify(root);
  if(process.argv.includes('--verify'))return;
  if(meta.llama)process.env.SPUD_LLAMA_SERVER=require('../src/spud/local-runtime').binary(root);
  if(meta.gguf)process.env.SPUD_GGUF=path.join(root,'weights',meta.gguf);
  const launch=require('../src/spud/browser').openBrowser;
  const app=await require('../src/spud/start').start({launch});
  for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>app.close());
  console.log('Open '+app.url);
  await launch(app.url).catch(()=>console.log('Use the launch link above.'));
}
if(require.main===module)start().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={hash,manifest,verify};
