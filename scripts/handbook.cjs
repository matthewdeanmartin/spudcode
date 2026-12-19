'use strict';
// Usable before npm installation, with only the shipped files and Node.
const {serve,matches,read}=require('../src/spud/handbook');
if(process.argv[2]==='--read'){
  const name=process.argv[3]||'llms.txt';
  const {agents}=read();
  if(!Object.hasOwn(agents,name)){
    console.error('Unknown guide. Run node scripts/handbook.cjs --read for the index.');
    process.exitCode=1;
  }else process.stdout.write(agents[name]);
  return;
}
const server=require('node:http').createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+server.address().port||req.method!=='GET')return res.writeHead(403).end();
  if(req.url==='/')return res.writeHead(302,{Location:'/docs/install.html'}).end();
  if(!matches(req.url))return res.writeHead(404).end();
  serve(req,res);
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/docs/'));
