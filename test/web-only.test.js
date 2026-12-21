'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {options,start}=require('../scripts/web.cjs');
test('Web launcher opens without a model and rejects terminal switches',async t=>{
  for(const args of [['--mode','sandbox'],['--shell','bash'],['--task','test']])assert.throws(()=>options(args));
  const app=await start(['--no-browser','--endpoint','http://127.0.0.1:1/v1']);
  t.after(()=>app.close());
  const page=await fetch(app.url);
  assert.equal(page.status,200);
  assert.match(await page.text(),/browser-work.js/);
});
