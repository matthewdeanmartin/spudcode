'use strict';
const {randomBytes,createHash}=require('node:crypto');
const http=require('node:http');
const {once}=require('node:events');
const root='https://openrouter.ai/api/v1';
function vault(){
  const {Entry}=require('@napi-rs/keyring');
  return new Entry('SpudCode','openrouter',{linux:{store:'secret-service'}});
}
function load(){
  if(!require('./discovery').read().vault)return;
  try{return vault().getPassword()}catch{return null}
}
async function verify(send,key){
  if(typeof key!=='string'||!/^[!-~]{8,512}$/.test(key))throw Error('Enter a valid OpenRouter key.');
  let r,data;
  try{
    r=await send(root+'/key',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(12000),redirect:'error'});
    data=(await r.json()).data;
  }catch{throw Error('Could not reach OpenRouter to check this key.')}
  if(!r.ok||!Number.isFinite(data?.usage))throw Error('Key check failed (HTTP '+r.status+'). Check access and try again.');
  const info={};
  for(const k of ['usage','usage_monthly','limit','limit_remaining'])info[k]=Number.isFinite(data[k])?data[k]:null;
  return info;
}
async function authorize(send,limit){
  if(!Number.isFinite(limit)||limit<=0||limit>=1e6||Number(limit.toFixed(2))!==limit)
    throw Error('Choose a positive USD key limit with at most two decimal places.');
  const verifier=randomBytes(48).toString('base64url');
  const challenge=createHash('sha256').update(verifier).digest('base64url');
  const path='/callback/'+randomBytes(24).toString('hex');
  const controller=new AbortController();
  let host,used=false,error='',pending;
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','text/plain; charset=utf-8');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
    if(req.method!=='GET'||req.headers.host!==host||used||!req.url.startsWith(path+'?'))return res.writeHead(404).end();
    used=true;server.close();
    try{
      const code=new URL(req.url,'http://'+host).searchParams.get('code');
      if(!code||code.length>2048)throw Error();
      const r=await send(root+'/auth/keys',{method:'POST',redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code,code_verifier:verifier,code_challenge_method:'S256'})});
      const {key}=await r.json();
      if(!r.ok||!key||controller.signal.aborted)throw Error();
      pending=key;
      res.end('Return to SpudCode to finish connecting. You can close this tab.');
    }catch{error='Sign-in failed or was cancelled. Try again.';res.writeHead(400).end(error)}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  host='localhost:'+server.address().port;
  const url='https://openrouter.ai/auth?'+new URLSearchParams({callback_url:'http://'+host+path,
    code_challenge:challenge,code_challenge_method:'S256',key_label:'SpudCode',limit:String(limit)});
  const timeout=setTimeout(cancel,180000).unref();
  function cancel(){
    clearTimeout(timeout);controller.abort();server.close();server.closeAllConnections();pending=undefined;
    error='Sign-in expired. Start again.';
  }
  return {url,cancel,take(){
    if(error)throw Error(error);
    if(!pending)return;
    const key=pending;cancel();return key;
  }};
}
module.exports={vault,load,verify,authorize};
