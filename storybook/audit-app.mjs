// Exercise the actual application shell, which component stories don't include.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import fixtures from '../scripts/demos/server.cjs';

const common={
  projects:'Projects','settings/models':null,bench:'Benchmark history',
  analytics:'Benchmark analytics',help:'Projects and sessions'
};
const installed={...common,gallery:'App Gallery','projects?create=1':'New project','projects/Workshop?tab=task':'Workshop',
  workspace:'Workshop',files:'Project files',viewer:'Session viewer',jobs:'Background jobs',
  'settings/harness':'Harness','settings/privacy':'Privacy'};
const demo={...common,home:'Build small apps with small language models'};
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
const failures=[];
async function audit(routes,isDemo){
  const server=await fixtures.start({id:'audit',seed:true,demo:isDemo});
  const page=await browser.newPage();
  try{
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>failures.push(e.message));
    await page.addInitScript({path:'node_modules/axe-core/axe.min.js'});
    await page.goto(server.url);
    await page.getByRole('navigation',{name:'Main'}).waitFor();
    if(!isDemo)await page.evaluate(async()=>{
      await api('switch',{id:'applet-web',name:'Workshop'});
      await refreshContext();
    });
    for(const [route,heading] of Object.entries(routes)){
      await page.evaluate(route=>location.hash='#/'+route,route);
      await page.getByRole('main').getByRole('heading',{name:heading||(isDemo?'Demo models':'Providers'),exact:true,level:1}).waitFor({state:'attached'});
      const label=(isDemo?'Demo ':'Installed ')+route;
      const problems=await page.evaluate(async()=>{
        await document.fonts.ready;
        return (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
      });
      assert.ok(await page.locator('details,.usa-accordion__button').count()<=3,label);
      if(problems.length)failures.push([label,problems]);
      console.log(label,problems.length);
    }
  }finally{await page.close();server.close()}
}
try{
  await audit(installed,false);
  await audit(demo,true);
  assert.deepEqual(failures,[]);
}finally{await browser.close()}
