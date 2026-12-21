'use strict';
const http=require('node:http');
function localPort(base) {
  const match = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/v1\/?$/.exec(base);
  if (!match || Number(match[1]) > 65535) throw new Error('Expected http://127.0.0.1:PORT/v1');
  return Number(match[1]);
}

function request(port, data, signal, path) {
  return new Promise((resolve,reject) => {
    const req = http.request({hostname:'127.0.0.1',port,signal,agent:false,
      path:data ? '/v1/chat/completions' : path||'/v1/models',
      method:data ? 'POST' : 'GET',headers:{'content-type':'application/json'}}, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('error',reject);
      res.on('data',chunk => {
        raw += chunk;
        if (raw.length > 4194304) res.destroy(new Error('Oversized model response'));
      });
      res.on('end',() => {
        try { resolve({status:res.statusCode,body:JSON.parse(raw)}); }
        catch (err) { reject(err); }
      });
    });
    req.on('error',reject);
    req.end(data && JSON.stringify(data));
  });
}

module.exports={localPort,request};
