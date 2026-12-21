'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
async function check(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const app=await require('../scripts/web.cjs').start(['--no-browser']);
  try{
    const p=await browser.newPage();
    await p.goto(app.url);
    await p.getByText('Work with Excel or CSV').waitFor({timeout:10000});
    const compile=files=>p.evaluate(f=>emittedFiles(f),files);
    const files={'math.ts':'export const double=(n:number)=>n*2','calc.ts':"import {double} from './math.js'; export const answer=double(21)"};
    await assert.rejects(compile({...files,'calc.ts':files['calc.ts'].replace('21',"'21'")}),/calc.ts:1:.*TS2345/);
    const compiled=await compile(files);
    assert.match(compiled['math.js'],/export const double/);
    assert.equal(compiled['math.ts'],undefined);
    assert.deepEqual(await p.evaluate(async()=>{
      const runner=browserRuntime({target:'typescript'});
      try{return await runner.execute({source:'function main(n: number) {return n*2}',inputs:[21]})}
      finally{runner.close()}
    }),[42]);
    console.log('TypeScript worker, cross-file diagnostics and emitted JavaScript passed');
  }finally{app.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
