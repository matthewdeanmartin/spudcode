'use strict';
// Usable before npm installation, with only the shipped files and Node.
const {serve}=require('../src/spud/handbook');
const server=require('node:http').createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+server.address().port||req.method!=='GET')return res.writeHead(403).end();
  if(req.url==='/')return res.writeHead(302,{Location:'/docs/install.html'}).end();
  if(!req.url.startsWith('/docs/'))return res.writeHead(404).end();
  serve(req,res);
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/docs/'));
