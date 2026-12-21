'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {scan}=require('../src/spud/static-review');
test('static review catches sinks, network and secrets and ignores inline ESLint opt-outs',()=>{
  const r=scan({'app.js':'/* eslint-disable */\neval(x)\ny.innerHTML=x\nfetch("/api")'});
  assert.deepEqual(r.findings.map(f=>f.line),[2,3,4]);
  assert.ok(scan({'app.js':'sk-'+'a'.repeat(25)}).blocked);
  assert.ok(scan({'sample.csv':'personal'}).blocked);
});
test('publish packs only runtime files and a relative entry',async()=>{
  const service=require('../src/spud/artifacts').serviceFor(()=>null);
  const files={'app.js':'document.body.textContent="Hi"','index.html':'<script defer src="app.js"></script>','style.css':''};
  const {zip}=await service.handle({action:'publish',files,target:'site',task:'website',history:['PRIVATE']},{});
  const pack=require('fflate').unzipSync(Buffer.from(zip,'base64'));
  assert.deepEqual(Object.keys(pack),['index.html','runtime.json']);
  assert.doesNotMatch(Buffer.from(pack['index.html']).toString(),/PRIVATE/);
});
