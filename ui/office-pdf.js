'use strict';
const {PDFDocument,PDFTextField,PDFCheckBox,PDFName,degrees}=require('pdf-lib');
const {zipSync}=require('fflate');
const pdf=require('pdfjs-dist/build/pdf.mjs');
globalThis.pdfjsWorker=require('pdfjs-dist/build/pdf.worker.mjs');
async function sample(lines){
  const doc=await PDFDocument.create();
  for(const text of lines)doc.addPage().drawText(text,{x:50,y:700,size:12});
  return doc.save();
}
module.exports=function register({add,example,table,report,fail}){
  async function load(bytes){
    const doc=await PDFDocument.load(bytes);
    if(doc.getPageCount()>200)fail('Use at most 200 pages.');
    for(const [,obj] of doc.context.enumerateIndirectObjects()){
      const dict=obj.dict||obj;
      if(!dict?.has||!dict?.get)continue;
      if(['AA','JS','JavaScript','OpenAction','EmbeddedFiles','XFA','RichMediaContent','ByteRange'].some(k=>dict.has(PDFName.of(k)))||
        ['JavaScript','Launch','SubmitForm','GoToR','ImportData'].some(k=>String(dict.get(PDFName.of('S')))==='/'+k)||
        String(dict.get(PDFName.of('FT')))==='/Sig')fail('Signed, scripted or embedded PDF content is unsupported.');
    }
    return doc;
  }
  add('PDF packet builder','Select PDFs. Enter one line per page as filename, page number and optional clockwise rotation. The index occupies page 1. Leave blank for all pages in file order.',
    async()=>[example('one.pdf',await sample(['A','B'])),example('two.pdf',await sample(['C']))],
    async(files,options)=>{
      const docs=new Map(),all=[];
      for(const file of files){
        if(docs.has(file.name))fail('Use unique names.');
        const doc=await load(await file.arrayBuffer());
        docs.set(file.name,doc);
        for(let i=1;i<=doc.getPageCount();i++)all.push([file.name,i,0]);
      }
      const plan=options.trim()?options.trim().split(/\r?\n/).map(s=>s.split(',').map(v=>v.trim())):all;
      if(plan.length>42)fail('Select up to 42 pages for one index.');
      const output=await PDFDocument.create(),index=output.addPage(),labels=[];
      index.drawText('Contents',{x:45,y:780,size:18});
      for(const [i,[file,n,angle=0]] of plan.entries()){
        const doc=docs.get(file);
        if(!doc||!Number.isInteger(+n)||+n<1||+n>doc.getPageCount()||![0,90,180,270].includes(+angle))fail('Check page selection on line '+(i+1));
        const [page]=await output.copyPages(doc,[+n-1]);
        page.setRotation(degrees((page.getRotation().angle+Number(angle))%360));
        output.addPage(page);
        const label=(i+2)+'   '+file+'   page '+n;
        labels.push(label);index.drawText(label.replace(/[^\x20-\x7e]/g,'?').slice(0,85),{x:45,y:750-i*17,size:11});
      }
      const bytes=await output.save();
      if((await load(bytes)).getPageCount()!==plan.length+1)fail('Page verification failed.');
      return {name:'packet.pdf',bytes,preview:labels.join('\n')};
    },'');
  add('PDF form assistant','Choose one unsigned PDF form and one table. Headers must match field names ignoring case. Use true or false for checkboxes. Supports text and checkbox fields only.',
    async()=>{
      const doc=await PDFDocument.create(),page=doc.addPage(),form=doc.getForm();
      form.createTextField('Name').addToPage(page,{x:40,y:620,width:150,height:25});
      form.createCheckBox('Approved').addToPage(page,{x:40,y:550,width:20,height:20});
      return [example('form.pdf',await doc.save()),example('data.csv','Name,Approved\nJo,true\nLin,false')];
    },async files=>{
      const file=files.find(f=>/\.pdf$/i.test(f.name));
      if(!file||files.length!==2)fail('Choose a form and one table.');
      const bytes=await file.arrayBuffer(),template=await load(bytes),fields=template.getForm().getFields();
      if(!fields.length||fields.some(f=>!(f instanceof PDFTextField||f instanceof PDFCheckBox)))fail('Use a fillable form with text and checkboxes only.');
      const keys=fields.map(f=>f.getName().toLowerCase());
      if(new Set(keys).size!==keys.length)fail('Field names are ambiguous.');
      const rows=await table(files.find(f=>f!==file),keys),out={};
      if(!rows.length||rows.length>30||rows.length*file.size>16777216)fail('Use a smaller template or 1–30 rows.');
      for(const [i,row] of rows.entries()){
        const doc=await load(bytes),form=doc.getForm();
        for(const k of Object.keys(row))if(k!=='_source'&&!keys.includes(k))fail('Unknown field '+k);
        for(const field of form.getFields()){
          const value=row[field.getName().toLowerCase()];
          if(field instanceof PDFTextField)field.setText(value);
          else if(/^true$/i.test(value))field.check();
          else if(/^false$/i.test(value))field.uncheck();
          else fail('Expected true or false for '+field.getName());
        }
        const data=await doc.save(),check=(await load(data)).getForm();
        for(const field of check.getFields()){
          const value=row[field.getName().toLowerCase()];
          if(field instanceof PDFTextField?(field.getText()||'')!==value:field.isChecked()!==(value.toLowerCase()==='true'))fail('Field verification failed.');
        }
        out['form-'+(i+1)+'.pdf']=data;
      }
      return {name:'forms.zip',bytes:zipSync(out),preview:rows.length+' verified forms · '+keys.join(', ')};
    });
  add('PDF invoice register','Choose text PDFs with one invoice per page. Looks for Vendor, Date (YYYY-MM-DD) and Total (currency code and amount). Scans need OCR elsewhere. Review uncertain entries.',
    async()=>[example('invoice.pdf',await sample(['Vendor: Transit   Date: 2026-01-02   Total: USD 10.40']))],
    async files=>{
      const rows=[];
      for(const file of files){
        const data=new Uint8Array(await file.arrayBuffer());
        await load(data);
        const job=pdf.getDocument({data,isEvalSupported:false,useWasm:false,disableFontFace:true,stopAtErrors:true});
        try{
          const doc=await job.promise;
          for(let i=1;i<=doc.numPages;i++){
            const page=await doc.getPage(i),text=(await page.getTextContent()).items.map(item=>item.str||'').join(' ').trim();
            const vendor=text.match(/\bVendor\s*:?\s*(.+?)(?=\s+(?:Date|Total)\b|$)/i)?.[1]||'';
            const date=text.match(/\bDate\s*:?\s*(\d{4}-\d\d-\d\d)\b/i)?.[1]||'';
            const totals=[...text.matchAll(/\bTotal\s*:?\s*([A-Z]{3})\s+(\d+\.\d\d)\b/gi)];
            const [,currency='',amount='']=totals[0]||[];
            const validDate=Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date);
            const status=!text?'No text · OCR needed':!vendor||!validDate||totals.length!==1||!/^(USD|EUR|GBP|CAD|AUD)$/i.test(currency)?'Review':'Parsed';
            rows.push({file:file.name,page:i,vendor,date,currency,amount,status});
            page.cleanup();
          }
        }finally{await job.destroy()}
      }
      return report({Invoices:rows});
    });
};
