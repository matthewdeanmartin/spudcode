'use strict';
const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const secret=()=>randomBytes(32).toString('hex');

function openBrowser(url){
  const [cmd,...args]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler']:
    [process.platform==='darwin'?'open':'xdg-open'];
  return new Promise((resolve,reject)=>{
    const child=spawn(cmd,[...args,url],{windowsHide:true,stdio:'ignore'});
    child.once('error',reject);
    child.once('exit',code=>code===0?resolve():reject(Error('Browser launch failed')));
  });
}

// Loopback cookies span ports. Use a different unguessable path for each process
// and validate Host and Origin separately on every request.
function access(origin,launch){
  const prefix='/api/'+secret()+'/';
  const cookie='spud='+secret();
  let last=0;
  const links=new Map();
  function issue(){
    const token=secret();
    links.set(token,Date.now()+120000);
    return origin+'/#'+token;
  }
  async function authorize(req,res,json){
    const deny=()=>json(403,{error:'Reconnect this browser to the local workspace.'});
    if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return deny();
    if(req.url==='/bootstrap'){
      const auth=req.headers.authorization;
      if(auth){
        const token=auth.slice(7);
        if(!auth.startsWith('Bearer ')||!(links.get(token)>Date.now()))return deny();
        links.delete(token);
        res.setHeader('Set-Cookie',cookie+'; Path='+prefix+'; HttpOnly; SameSite=Strict'+(origin.startsWith('https:')?'; Secure':''));
      }
      return json(200,{prefix,canLaunch:!!launch});
    }
    if(req.url==='/reconnect'){
      if(!launch||req.headers['sec-fetch-site']!=='same-origin')return deny();
      if(Date.now()-last<5000)return json(429,{error:'Wait five seconds before trying again.'});
      last=Date.now();
      for(const [key,time] of links)if(time<=last)links.delete(key);
      try{await launch(issue())}catch{return json(503,{error:'Could not open your default browser. Restart the web app and use the new launch link.'})}
      return json(200,{});
    }
    if(!req.url.startsWith(prefix)||!req.headers.cookie?.split(/;\s*/).includes(cookie))return deny();
    req.url=req.url.slice(prefix.length-1);
    return true;
  }
  return {issue,authorize};
}
module.exports={access,openBrowser};
