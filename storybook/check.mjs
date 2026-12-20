import assert from 'node:assert/strict';
import fs from 'node:fs';
import {preview} from 'vite';
import {chromium} from 'playwright-core';

import {compare,samples} from './visuals.mjs';
import {census} from './design.mjs';
const {sources,lines}=census();
const probes={name:'production-coverage',configurePreviewServer(server){
  server.middlewares.use((req,res,next)=>{
    const path=req.url.split('?')[0];
    if(!sources.has(path))return next();
    res.setHeader('Content-Type','text/javascript');
    res.end(sources.get(path));
  });
}};
const server=await preview({plugins:[probes],build:{outDir:'storybook-static'},preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  const page=await browser.newPage({viewport:{width:390,height:800}});
  page.setDefaultTimeout(7000);
  const failures=[];
  page.on('pageerror',e=>{console.error(e.message);failures.push(e.message)});
  page.on('response',r=>{if(r.status()>=400)failures.push(r.url())});
  page.on('dialog',async d=>{failures.push('Native '+d.type());await d.dismiss()});
  async function audit(context,target=page){
    const violations=await target.evaluate(async selector=>(await window.axe.run(document.querySelector(selector))).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),context);
    if(violations.length)failures.push([page.url(),violations]);
  }
  const stories=Object.values(JSON.parse(fs.readFileSync('storybook-static/index.json')).entries).filter(s=>s.type==='story');
  assert.ok(stories.length);
  for(const row of lines){
    const matches=stories.filter(s=>s.id.endsWith('--'+row.story));
    assert.equal(matches.length,1,'Missing or ambiguous story '+row.story);
    row.id=matches[0].id;
  }
  async function checkStory(id){
    const story=id.split('--')[1];
    if(process.argv.includes('--visual-only')&&!samples.has(story))return;
    await page.goto(origin+'/iframe.html?viewMode=story&globals=a11y.manual:!true&id='+id);
    const root=page.locator('#storybook-root');
    await root.locator('main').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
    let frame;
    const production=root.locator('iframe[data-production]');
    if(await production.count()){
      frame=await (await production.elementHandle()).contentFrame();
      await frame.locator('main').first().waitFor({state:'attached'});
      await frame.evaluate(()=>document.fonts.ready);
      await frame.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
      await audit('body',frame);
      if(!await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))failures.push([id,'horizontal overflow']);
      assert.ok(await frame.locator('details, .usa-accordion__button').count()<=3,id);
      if(samples.has(story)){
        const mismatch=await compare(story,frame.locator('main').first());
        if(mismatch)failures.push(mismatch);
      }
      const triggers={'event-inspector':'Open X-ray','save-candidate':'Save to project',
        'save-temporary':'Save to project','session-tools':'Export session',harness:'New profile',profiles:'New profile',website:'Export options',
        licenses:'SpudCode',practice:'Eliza · 0B',home:'Try a file review'};
      if(story==='workspace'){
        const workflow=frame.getByRole('button',{name:'About workflows'});
        await workflow.click();
        const helpDialog=frame.getByRole('dialog',{name:'Choose a workflow'});
        await helpDialog.getByText('Unguided Agent, tools and scripts',{exact:true}).waitFor();
        await audit('dialog[open]',frame);
        await page.keyboard.press('Escape');
        await helpDialog.waitFor({state:'hidden'});
        const tip=frame.getByRole('button',{name:'About follow-up tasks'});
        await tip.focus();
        const help=frame.getByRole('tooltip').filter({hasText:'/clear'});
        await help.waitFor();
        await tip.press('Escape');
        await help.waitFor({state:'hidden'});
        await frame.getByRole('button',{name:'Change model'}).click();
        const picker=frame.locator('dialog[open]');
        await picker.getByLabel('Provider',{exact:true}).selectOption('openrouter');
        await picker.getByRole('button',{name:'Pear',exact:true}).click();
        assert.equal(await picker.getByLabel('Workspace model',{exact:true}).inputValue(),'orchard/pear');
        await audit('dialog[open]',frame);
        await page.keyboard.press('Escape');
        await picker.waitFor({state:'hidden'});
      }
      if(story==='temporary-browser'){
        await frame.getByRole('button',{name:'Start workspace'}).waitFor();
        assert.equal(await frame.locator('#new-name').count(),0);
        assert.equal(await frame.locator('.typeDetail .execution').innerText(),'In browser');
      }
      if(story==='office-data'){
        await frame.getByRole('button',{name:'Read the task'}).click();
        await frame.getByText('Remove duplicate expense IDs and total the rows.').waitFor();
        assert.ok(await frame.getByRole('button',{name:'Download sample CSV'}).isVisible());
      }
      if(story==='credits')for(const author of ['jukefr','ghtkuhn','mebassett','fredespi','rancidone']){
        const repo=author==='jukefr'?'itsy':'smallcode';
        assert.equal(await frame.getByRole('link',{name:new RegExp(author)}).getAttribute('href'),'https://github.com/'+author+'/'+repo);
      }
      if(story==='website'){
        await frame.getByRole('button',{name:'Preview website'}).click();
        await frame.getByLabel('Width').waitFor();
        await frame.getByRole('button',{name:'Fork as project'}).click();
        await frame.getByLabel('New project name').waitFor();
        await page.keyboard.press('Escape');
      }
      if(triggers[story]){
        await frame.getByRole('button',{name:triggers[story],exact:true}).click();
        const area=['harness','profiles'].includes(story)?'.tuneEditor':'dialog[open]';
        await frame.locator(area).waitFor();
        await audit(area,frame);
      }
      if(story==='portable'){
        const copy=frame.frameLocator('iframe[title="Standalone replay"]');
        await copy.getByRole('button',{name:'Compact',exact:true}).click();
        await copy.getByRole('button',{name:'Show all',exact:true}).click();
        assert.equal(await copy.getByRole('button',{name:'Show all',exact:true}).getAttribute('aria-pressed'),'true');
      }
      if(story==='settings'){
        await frame.getByLabel('After download').selectOption('ollama');
        await frame.getByRole('button',{name:'Download and verify'}).click();
        await frame.getByRole('button',{name:'Select in provider settings'}).click();
        await frame.locator('select[aria-label="Model"]:focus').waitFor();
        assert.equal(await frame.getByLabel('Model',{exact:true}).inputValue(),'orchard/pear-7b');
      }
      if(story==='local-download'){
        await frame.getByLabel('Download with').selectOption('powershell');
        await frame.getByLabel('After download').selectOption('ollama');
        await frame.getByRole('button',{name:'Download and verify'}).click();
        await frame.getByText('Verified and saved.').waitFor();
        await audit('body',frame);
      }
      if(story==='provider'){
        await frame.getByLabel('Provider',{exact:true}).selectOption('openrouter');
        await frame.getByRole('button',{name:'Pear',exact:true}).click();
        const model=frame.getByLabel('Model',{exact:true});
        assert.equal(await model.inputValue(),'orchard/pear');
        await model.selectOption('orchard/apple');
        assert.equal(await model.inputValue(),'orchard/apple');
        await audit('body',frame);
      }
      if(story==='table'){
        await frame.getByRole('button',{name:'Checks'}).click();
        assert.equal(await frame.locator('th[aria-sort]').getAttribute('aria-sort'),'ascending');
      }
      if(story==='files'){
        await frame.getByRole('button',{name:'total.js'}).click();
        await frame.getByLabel('Find in file').fill('reduce');
        await frame.locator('pre').getByText(/reduce/).waitFor();
      }
      if(story==='info-tip'){
        await frame.getByRole('button').focus();
        await frame.getByRole('tooltip').waitFor();
        await page.keyboard.press('Escape');
      }
    }else{
      await audit('#storybook-root');
      if(samples.has(story)){
        const mismatch=await compare(story,root.locator('section[aria-label=Example]'));
        if(mismatch)failures.push(mismatch);
      }
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id);
    assert.ok(await root.locator('details, .usa-accordion__button').count()<=3);
    for(const control of await root.locator('.usa-accordion__button').all()){
      const region=page.locator('#'+await control.getAttribute('aria-controls'));
      assert.equal(await region.count(),1);
      await control.focus();
      for(const key of ['Space','Enter']){
        const before=await region.isVisible();
        await control.press(key);
        assert.equal(await region.isVisible(),!before);
        assert.equal(await control.getAttribute('aria-expanded'),String(!before));
      }
    }
    if(/--(session-title|discard-draft|export-options)$/.test(id)){
      const trigger=root.getByRole('button').first();
      await trigger.focus();
      await trigger.press('Enter');
      const dialog=page.getByRole('dialog');
      await dialog.waitFor();
      await audit('dialog[open]');
      if(id.endsWith('discard-draft'))assert.equal(await page.locator(':focus').innerText(),'Cancel');
      if(id.endsWith('session-title')){
        await page.getByLabel('Session title').fill('   ');
        assert.ok(await dialog.getByText('Create session').isDisabled());
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      assert.ok(await trigger.evaluate(el=>el===document.activeElement),id);
      if(id.endsWith('session-title')){
        await trigger.click();
        await page.getByLabel('Session title').fill('Review');
        await page.keyboard.press('Enter');
        await root.getByText('Review',{exact:true}).waitFor();
      }
    }
    if(story==='inventory'){
      await root.getByLabel('Find a component').fill('projects.ProfilePicker');
      await root.getByRole('link',{name:'profiles',exact:true}).waitFor();
      assert.equal(await root.locator('tbody tr').count(),1);
    }
    if(id.endsWith('--task-and-examples')){
      await page.getByLabel('Expected output 1').fill('invalid');
      await page.getByText('Edit as JSON').click();
      await root.getByRole('alert').waitFor();
      await page.getByLabel('Expected output 1').fill('4');
      await page.getByText('Edit as JSON').click();
      assert.equal(await page.getByLabel('Examples · JSON',{exact:false}).inputValue(),'[[2,4],[7,14]]');
    }
    if(id.endsWith('--transcript')){
      for(const label of ['Show all','Compact']){
        await root.getByRole('button',{name:label}).click();
        assert.ok(await root.getByRole('alert').isVisible());
      }
    }
    const executed=await (frame||page).evaluate(()=>[...window.__spudRendered||[]]);
    for(const row of lines.filter(r=>r.id===id)){
      row.covered=row.component.endsWith('.html')?(await production.getAttribute('src')).includes('/'+row.component.replace('.html','-fixture.html')):executed.includes(row.component);
      if(!row.covered)failures.push([id,'Missing production component '+row.component]);
    }
    console.log(id);
  }
  for(const {id} of stories){
    try{await checkStory(id)}catch(error){
      console.error(id,error);
      failures.push([id,error.message]);
    }
  }
  if(!process.argv.includes('--visual-only'))fs.writeFileSync('coverage.json',JSON.stringify(lines,null,2)+'\n');
  if(!process.argv.includes('--visual-only'))console.log(lines.filter(r=>r.covered).length+'/'+lines.length+' production mappings in '+stories.length+' stories');
  if(failures.length)throw Error(JSON.stringify(failures,null,1));
}finally{
  await browser?.close();
  await server.close();
}
