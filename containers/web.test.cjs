'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {web}=require('./managed');
const source=[
  'import {Hono} from "hono";',
  'const app=new Hono();',
  'app.get("/name", async c=>{',
  '  const row=await c.env.DB.prepare("SELECT name FROM users LIMIT 1").first();',
  '  return c.text(row.name);',
  '});',
  'export default app;',
].join('\n');
const migration="CREATE TABLE users(name TEXT); INSERT INTO users VALUES('Ada');";
const html='<button>Count</button><output>0</output><script>document.querySelector("button").onclick=()=>document.querySelector("output").value++</script>';

test('Hono on Wrangler reads local D1 and loses state in a fresh worker',async()=>{
  const good=await web({source,migration,route:'/name'});
  assert.equal(good.result.status,200,JSON.stringify(good.result));
  assert.equal(good.result.body,'Ada');
  const missing=await web({source,route:'/name'});
  assert.equal(missing.result.status,500);
});
test('sandboxed Chromium handles a native DOM interaction',async t=>{
  const {result}=await web({html,click:'button',selector:'output'});
  if (result.blocked && /sandbox|namespace|Operation not permitted/i.test(result.error)) {
    t.skip('Chromium sandbox unavailable under Docker isolation');
    return;
  }
  assert.equal(result.body,'1',result.error);
});
