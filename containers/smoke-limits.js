'use strict';
const assert=require('node:assert/strict');
const {prepare}=require('./managed');
const {verify}=require('../src/managed/checks');
const templates=require('./templates');
const samples={
  python:['while True: pass','open("/opt/managed/bogus","w")'],
  javascript:['while(true) {}','import fs from "node:fs"; fs.writeFileSync("/opt/managed/bogus","x")'],
  lua:['while true do end','assert(io.open("/opt/managed/bogus","w"))'],
  bash:['sleep 10','echo x > /opt/managed/bogus'],
  powershell:['Start-Sleep 10','[IO.File]::WriteAllText("/opt/managed/bogus","x")'],
  sqlite:['WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq) SELECT sum(i) FROM seq',
    "ATTACH DATABASE '/opt/managed/bogus' AS blocked"],
};
async function main() {
  for (const [profile,[slow,write]] of Object.entries(samples)) {
    const env=await prepare('version=1\nprofile="'+profile+'"\nentry="'+templates[profile].entry+'"\nchecks=["case"]');
    const fixture={case:{input:'',expected:''}};
    for (const [source,kind] of [[slow,'timeout'],[write,'error']]) {
      const r=await verify(env,source,fixture);
      assert.equal(r.results[0].kind,kind,JSON.stringify(r));
      console.log(profile,kind,'OK');
    }
    assert.equal((await verify(env,slow,{})).results[0].kind,'missing');
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
