'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const files=new Map([['/','index.html'],...['deck.js','slides.js','decisions.js','deck.css'].map(n=>['/'+n,n]),
  ['/vue.js','../../ui/vendor/vue.js'],
  ...['components.css','sourcesanspro-regular-webfont.woff2','sourcesanspro-bold-webfont.woff2','Latin-Merriweather-Bold.woff2'].map(n=>['/'+n,'../../ui/vendor/uswds/'+n])]);
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2'};
function serve(port=4186){
  const server=http.createServer((req,res)=>{
    const file=files.get(req.url);
    if(!file||req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port)
      return res.writeHead(404).end();
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type',mime[path.extname(file)]);
    fs.createReadStream(path.resolve(__dirname,file)).on('error',()=>res.destroy()).pipe(res);
  });
  return server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
}
module.exports={serve};
if(require.main===module)serve();
