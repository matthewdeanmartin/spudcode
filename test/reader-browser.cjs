'use strict';
const {chromium}=require('playwright-core'),X=require('@e965/xlsx'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
// Fictional listings shaped like a real export. Repeated and blank headers, and pages of text in one cell.
const long=i=>'The Opportunity:\r\nHelp client '+i+' with '+(i%7?'spreadsheets':'Python and Django')+'.\r\n\r\nYou Have:\r\n• Experience with '+(i%7?'filing':'Python')+'\r\n• '+'Plain detail about the work. '.repeat(220);
const grid=[['Req ID','Job Title','Location','Location','','Job Description'],
  ...Array.from({length:800},(_,i)=>['R'+i,i%7?'Analyst '+i:'Developer '+i,i%2?'Springfield, IL':'Dayton, OH','East','x',long(i)])];
const wb=X.utils.book_new();
X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(grid),'Jobs');
const file=name=>name.endsWith('.csv')?{name,mimeType:'text/csv',buffer:Buffer.from(X.utils.sheet_to_csv(wb.Sheets.Jobs))}:
  {name,mimeType:'application/octet-stream',buffer:X.write(wb,{type:'buffer',bookType:'xlsx'})};
async function exercise(page,root){
  await root.locator('#file').setInputFiles(file('jobs.xlsx'));
  await root.getByText('800 of 800 rows').waitFor();
  assert.equal(await root.locator('#body h3').first().innerText(),'The Opportunity:');
  assert.equal(await root.locator('#body li').count(),2);
  assert.match(await root.locator('#facts').innerText(),/Location \(2\)/);
  await root.locator('#where').selectOption({label:'Springfield, IL'});
  await root.getByText('400 of 800 rows').waitFor();
  await root.locator('#about').fill('Ten years of Python and Django');
  await root.locator('#match').click();
  assert.match(await root.locator('#heading').innerText(),/^Developer/);
  assert.match(await root.locator('#matches').innerText(),/django/);
  await root.locator('#mark').selectOption('Yes');
  await root.locator('#notes').fill('Call, then "apply"');
  await root.locator('#next').click();
  assert.equal(await root.locator('#mark').inputValue(),'');
  const [dl]=await Promise.all([page.waitForEvent('download'),root.locator('#save').click()]);
  const buffer=fs.readFileSync(await dl.path());
  await root.locator('#file').setInputFiles({name:'reviewed-rows.csv',mimeType:'text/csv',buffer});
  await root.getByText('800 of 800 rows').waitFor();
  await root.locator('#decision').selectOption('Yes');
  await root.getByText('1 of 800 rows').waitFor();
  assert.equal(await root.locator('#notes').inputValue(),'Call, then "apply"');
  await root.locator('#file').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('only a header')});
  await root.getByText(/at least one data row/).waitFor();
  assert.ok(await root.locator('#workspace').isHidden());
  // A CSV above the 4 MB limit of the ordinary worksheet tool.
  assert.ok(file('jobs.csv').buffer.length>4*1024*1024);
  await root.locator('#file').setInputFiles(file('jobs.csv'));
  await root.getByText('800 of 800 rows').waitFor();
}
async function main(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const app=await require('../scripts/web.cjs').start(['--no-browser']);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-reader-'));
  try{
    const errors=[],open=async options=>{
      const page=await browser.newPage(options);
      page.setDefaultTimeout(20000);
      page.on('pageerror',e=>errors.push(e.message));
      return page;
    };
    const page=await open();
    await page.goto(app.url);
    await page.getByRole('link',{name:'Read long spreadsheet rows'}).click();
    await exercise(page,page.frameLocator('iframe[title="Website preview"]'));
    await page.getByRole('button',{name:'Export options'}).click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download standalone HTML'}).click()]);
    const html=path.join(dir,'reader.html');
    await dl.saveAs(html);
    assert.doesNotMatch(fs.readFileSync(html,'utf8'),/Developer 7\b/);
    const offline=await open({viewport:{width:390,height:800}}),requests=[];
    offline.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())});
    await offline.goto(pathToFileURL(html).href);
    await exercise(offline,offline);
    assert.ok(await offline.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.SPUD_PREVIEW){
      await offline.setViewportSize({width:1200,height:1100});
      await offline.screenshot({path:process.env.SPUD_PREVIEW});
    }
    assert.deepEqual([requests,errors],[[],[]]);
    console.log('Row reader handled 800 long rows, matching, decisions, a 4 MB+ CSV and offline export');
  }finally{app.close();await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
