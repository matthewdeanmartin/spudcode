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
    const query=moduleQuery=>p.evaluate(async ({files,moduleQuery})=>{
      const runtime=browserRuntime({target:'site'});
      try{return await runtime.execute({files,moduleQuery})}finally{runtime.close()}
    },{files,moduleQuery});
    const renamed=await query({action:'rename',path:'math.ts',selection:'double=',replacement:'twice'});
    assert.equal(renamed.ops.length,2);
    assert.ok(renamed.ops.every(op=>op.content.includes('twice')));
    const extracted=await query({action:'extract',path:'math.ts',selection:'n*2'});
    assert.match(extracted.ops[0].content,/function /);
    const compiled=await compile(files);
    assert.match(compiled['math.js'],/export const double/);
    assert.equal(compiled['math.ts'],undefined);
    assert.deepEqual(await p.evaluate(async()=>{
      const runner=browserRuntime({target:'typescript'});
      try{return await runner.execute({source:'function main(n: number) {return n*2}',inputs:[21]})}
      finally{runner.close()}
    }),[42]);
    assert.deepEqual(await p.evaluate(async()=>{
      const runner=browserRuntime({target:'sql'});
      const input={schema:'CREATE TABLE t (n INTEGER);',seed:'INSERT INTO t VALUES (1),(2);',unordered:true};
      try{
        const rows=await runner.execute({source:'BEGIN; DELETE FROM t; ROLLBACK; SELECT n FROM t;',inputs:[input,input]});
        return [rows,Applets.matches('sql',input,rows[0],[{n:2},{n:1}]),Applets.matches('sql',input,rows[0],[{n:2},{n:2}])];
      }finally{runner.close()}
    }),[[[{n:1},{n:2}],[{n:1},{n:2}]],true,false]);
    assert.deepEqual(await p.evaluate(async()=>{
      const runner=browserRuntime({target:'lua'});
      try{return await runner.execute({source:'function main(d) return {d.name, d.n*2, os==nil and io==nil and require==nil} end',inputs:[{name:'Café',n:3}]})}
      finally{runner.close()}
    }),[['Café',6,true]]);
    assert.deepEqual(await p.evaluate(async()=>{
      const md=browserRuntime({target:'markdown'}),schema=browserRuntime({target:'schema'});
      try{
        return [await md.execute({source:'# Title\n[Jump](#missing)',inputs:[{headings:['Title']}]}),
          await schema.execute({source:'{"type":"integer"}',inputs:[1,'1']})];
      }finally{md.close();schema.close()}
    }),[[['Missing anchor #missing']],[true,false]]);
    console.log('SQLite transactions, isolation and unordered grading passed');
    console.log('TypeScript worker, cross-file diagnostics and emitted JavaScript passed');
  }finally{app.close();await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
