'use strict';
const {chromium}=require('playwright-core'),X=require('@e965/xlsx'),assert=require('node:assert/strict');
const fs=require('node:fs');
async function run(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  const app=await require('../scripts/web.cjs').start(['--no-browser']);
  try{
    const wb=X.utils.book_new();
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['A'],['Test']]),'Cover');
    X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['Dept','Cost'],['East','1,001.25'],['West','65'],['East','2.50']]),'Sales');
    const page=await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(app.url);
    await page.getByText('Work with Excel or CSV').waitFor();
    assert.deepEqual(await page.evaluate(async()=>{
      const {items}=await api('project-types');
      return items.filter(t=>!['conversation','browser'].includes(t.env)||t.target==='wasm');
    }),[]);
    await page.evaluate(async()=>{
      for(const id of ['applet-docker','applet-wasm','flask']){
        try{await api('switch',{id,name:'Forbidden'});throw Error('Unexpected creation')}
        catch(e){if(!e.message.includes('Choose a browser project'))throw e}
      }
    });
    await page.getByText('Work with Excel or CSV').click();
    const frame=page.frameLocator('iframe[title="Website preview"]');
    await frame.locator('#file').setInputFiles({name:'sales.xlsx',mimeType:'application/octet-stream',buffer:X.write(wb,{type:'buffer',bookType:'xlsx'})});
    await frame.locator('#worksheet').selectOption('1');
    await frame.locator('#group').selectOption('Dept');
    await frame.locator('#sum').selectOption('Cost');
    await frame.locator('#result').getByText('1003.75').waitFor();
    await frame.locator('#sort').selectOption('Total');
    await frame.locator('#result tbody tr').first().getByText('West').waitFor();
    await frame.locator('#search').fill('east');
    await frame.getByText(/2 matching rows/).waitFor();
    const [dl]=await Promise.all([page.waitForEvent('download'),frame.locator('#excel').click()]);
    const rows=X.utils.sheet_to_json(X.read(fs.readFileSync(await dl.path())).Sheets.Results);
    assert.deepEqual(rows,[{Group:'East',Rows:2,Total:1003.75}]);
    await frame.locator('#sum').selectOption('Dept');
    await frame.getByText(/Cannot sum/).waitFor();
    assert.ok(await frame.locator('#excel').isDisabled());
    await frame.locator('#reset').click();
    await frame.getByText(/3 matching rows/).waitFor();
    await page.getByRole('button',{name:'Export options'}).click();
    const [portable]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download standalone HTML'}).click()]);
    const dest=require('node:path').resolve('.smallcode/exports/Spreadsheet.html');
    await portable.saveAs(dest);
    assert.ok(!fs.readFileSync(dest,'utf8').includes('1,001.25'));
    const offline=await browser.newPage();
    offline.setDefaultTimeout(8000);
    offline.on('pageerror',e=>errors.push(e.message));
    await offline.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
    await offline.goto(require('node:url').pathToFileURL(dest).href);
    await offline.locator('#file').setInputFiles({name:'sales.xlsx',mimeType:'application/octet-stream',buffer:X.write(wb,{type:'buffer',bookType:'xlsx'})});
    await offline.locator('#worksheet').selectOption('1');
    await offline.locator('#group').selectOption('Dept');
    await offline.locator('#sum').selectOption('Cost');
    await offline.locator('#result').getByText('1003.75').waitFor();
    await offline.close();
    assert.deepEqual(errors,[]);
    console.log('Installed spreadsheet workbook, grouping, sort, filter, export, invalid sum and reset passed');
  }finally{app.close();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
