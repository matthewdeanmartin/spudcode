'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
fs.mkdirSync(process.env.HOME,{recursive:true});
const cwd=fs.mkdtempSync('/tmp/web-');
process.chdir(cwd);
fs.symlinkSync('/opt/managed/node_modules','node_modules');
const wrangler='/opt/managed/node_modules/.bin/wrangler';

async function service({source,migration,route}) {
  fs.writeFileSync('worker.mjs',source);
  fs.writeFileSync('wrangler.toml',[
    'name="smallcode-local"','main="worker.mjs"','compatibility_date="2026-01-01"',
    '[[d1_databases]]','binding="DB"','database_name="demo"',
    'database_id="11111111-1111-4111-8111-111111111111"'
  ].join('\n'));
  if (migration) {
    fs.writeFileSync('migration.sql',migration);
    const r=spawnSync(wrangler,['d1','execute','demo','--local','--file','migration.sql'],
      {encoding:'utf8',timeout:18000,maxBuffer:65536});
    if (r.status!==0) throw new Error('Local migration failed '+(r.stderr+r.stdout).slice(-800));
  }
  const p=spawn(wrangler,['dev','--local','--ip','127.0.0.1','--port','8787'],{stdio:['ignore','pipe','pipe']});
  let logs='';
  for (const stream of [p.stdout,p.stderr]) stream.on('data',chunk=>{logs=(logs+chunk).slice(-1500);});
  try {
    for(let i=0;i<80 && p.exitCode===null;i++) {
      await wait(200);
      let response;
      try {
        response=await fetch('http://127.0.0.1:8787'+route,{redirect:'error',signal:AbortSignal.timeout(2500)});
      } catch {continue;}
      return {status:response.status,body:(await response.text()).slice(0,4096)};
    }
    throw new Error('Local Worker did not start '+logs);
  } finally {p.kill();}
}
async function browser({html,selector,click}) {
  const {chromium}=require('playwright-core');
  let instance;
  try {
    instance=await chromium.launch({executablePath:'/usr/bin/chromium',chromiumSandbox:true,timeout:10000});
  } catch(error) {
    return {blocked:true,error:error.message.slice(0,3000)};
  }
  try {
    const page=await instance.newPage();
    page.setDefaultTimeout(4000);
    await page.setContent(html);
    if (click) await page.locator(click).click();
    return {body:await page.locator(selector).innerText()};
  } finally {await instance.close();}
}
async function main(){
  const job=JSON.parse(fs.readFileSync(0,'utf8'));
  const result=job.html!==undefined ? await browser(job) : await service(job);
  process.stdout.write(JSON.stringify({result}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
