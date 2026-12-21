'use strict';
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const X=require('@e965/xlsx');
async function test(){
  const browser=await chromium.launch({channel:process.env.SPUD_CHROMIUM||'chrome'});
  try{
    const page=await browser.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
    const input={...require('../src/spud/office').artifact(),action:'html'};
    const {html}=await require('../src/spud/artifacts').serviceFor(()=>null).handle(input,{});
    fs.mkdirSync('.smallcode/exports',{recursive:true});
    fs.writeFileSync('.smallcode/exports/Office.html',html);
    await page.goto(require('node:url').pathToFileURL(require('node:path').resolve('.smallcode/exports/Office.html')).href);
    const count=await page.locator('#task option').count();
    assert.ok(count===10,JSON.stringify(errors));
    for(let i=0;i<count;i++){
      await page.selectOption('#task',{index:i});
      await page.click('#sample');
      await page.waitForFunction(()=>!document.querySelector('#sample').disabled);
      const error=await page.textContent('#error');
      assert.equal(error,'',i+' '+error);
      const [download]=await Promise.all([page.waitForEvent('download',{timeout:5000}),page.click('#save')]);
      const bytes=fs.readFileSync(await download.path());
      assert.ok(bytes.length>20);
      if(i===1){
        const book=X.read(bytes);
        assert.equal(X.utils.sheet_to_json(book.Sheets.Matched)[0].id,'001');
        assert.equal(X.utils.sheet_to_json(book.Sheets.Duplicates).length,3);
      }
      if(i===2)assert.equal(X.utils.sheet_to_json(X.read(bytes).Sheets.Summary)[0].cents,1300);
      if(i===4){
        const unzip=require('fflate').unzipSync;
        const letters=unzip(bytes);
        const text=Buffer.from(unzip(letters['letter-2.docx'])['word/document.xml']).toString();
        assert.match(text,/Renée/);assert.doesNotMatch(text,/Lee|\{\{/);
      }
      if(i===6)assert.match(bytes.toString(),/Moved[\s\S]*Removed.*Delete[\s\S]*Added/);
      if(i===7)assert.equal((await require('pdf-lib').PDFDocument.load(bytes)).getPageCount(),4);
      if(i===8){
        const forms=require('fflate').unzipSync(bytes);
        const form=(await require('pdf-lib').PDFDocument.load(forms['form-1.pdf'])).getForm();
        assert.equal(form.getTextField('Name').getText(),'Jo');
        assert.ok(form.getCheckBox('Approved').isChecked());
      }
      if(i===9)assert.equal(X.utils.sheet_to_json(X.read(bytes).Sheets.Invoices)[0].status,'Parsed');
      console.log(i+1,download.suggestedFilename(),bytes.length);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
