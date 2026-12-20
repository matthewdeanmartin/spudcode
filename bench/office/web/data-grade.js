'use strict';
const XLSX=require('@e965/xlsx'),Papa=require('papaparse');
function upload(input,excel){
  if(!excel)return {name:'office.csv',mimeType:'text/csv',buffer:Buffer.from(Papa.unparse(input))};
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(input),'Sheet1');
  return {name:'office.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:XLSX.write(wb,{type:'buffer',bookType:'xlsx'})};
}
// Both grading and voluntary inspection use the same upload lifecycle.
async function loadSheet(frame,input,excel=false){
  const before=await frame.locator('#status').innerText();
  await frame.locator('#file').setInputFiles(upload(input,excel));
  await frame.waitForFunction(old=>{
    const s=document.getElementById('status').textContent;
    return s!==old&&s!=='Reading…';
  },before);
}
function difference(columns,expected,actual){
  if(!Array.isArray(actual)||!Array.isArray(actual[0]))return 'No results table. Return an array of objects from the D.start callback.';
  if(JSON.stringify(columns)!==JSON.stringify(actual[0]))return 'Expected columns '+columns.join(', ')+'. Found '+actual[0].join(', ');
  if(actual.length!==expected.length+1)return 'Expected '+expected.length+' data rows, got '+(actual.length-1)+'.';
  for(const [i,row] of expected.entries())for(const [j,want] of row.entries()){
    const got=actual[i+1]?.[j];
    if(typeof want==='number'?got==null||String(got).trim()===''||!(Math.abs(Number(got)-want)<=0.001):got!==want)
      return 'Row '+(i+1)+', '+columns[j]+' expected '+JSON.stringify(want)+' but got '+JSON.stringify(got)+'.';
  }
}
// Capture the actual Blob in the opaque sandbox. Never write a download to the host.
function intercept(){
  const urls=new Map(),make=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{const key=make(blob);urls.set(key,blob);return key};
  window.captured=[];
  HTMLAnchorElement.prototype.click=function(){
    let blob=urls.get(this.href);
    if(!blob&&this.href.length<5500000&&this.href.startsWith('data:image/png;base64,')){
      const bytes=Uint8Array.from(atob(this.href.split(',')[1]),x=>x.charCodeAt(0));
      blob=new Blob([bytes],{type:'image/png'});
    }
    if(blob&&blob.size<=4*1024*1024)window.captured.push({name:this.download,blob});
  };
}
async function exportsFromPage(png){
  const {XLSX,Papa}=window.SpudData;
  const find=ext=>window.captured.find(c=>c.name.endsWith(ext))?.blob;
  const csv=find('.csv'),xlsx=find('.xlsx');
  if(!csv||!xlsx)throw Error('Download both CSV and Excel files.');
  const book=XLSX.read(await xlsx.arrayBuffer(),{type:'array',sheetRows:100});
  const sheet=book.Sheets[book.SheetNames[0]];
  if(!sheet||!sheet['!ref']||XLSX.utils.decode_range(sheet['!ref']).e.c>=100)throw Error('Check the Excel sheet layout.');
  if(png){
    const chart=find('.png');
    if(!chart||chart.type!=='image/png')throw Error('Export the trend as a PNG file.');
    const bitmap=await createImageBitmap(chart),c=document.querySelector('#trend');
    if(!bitmap.width||bitmap.width!==c.width||bitmap.height!==c.height)throw Error('PNG dimensions do not match the trend canvas.');
    const canvas=document.createElement('canvas');
    canvas.width=c.width;canvas.height=c.height;
    canvas.getContext('2d').drawImage(bitmap,0,0);
    bitmap.close();
    const pixels=el=>el.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const a=pixels(canvas),b=pixels(c);
    // PNG round trips can round the RGB values of translucent pixels.
    for(let i=0;i<a.length;i+=4){
      if(Math.abs(a[i+3]-b[i+3])>1)throw Error('PNG opacity differs from the trend chart.');
      for(let j=i;j<i+3;j++)if(Math.abs(a[j]*a[i+3]-b[j]*b[i+3])>510)
        throw Error('PNG colors differ from the trend chart.');
    }
  }
  return [Papa.parse(await csv.text(),{skipEmptyLines:true}).data,XLSX.utils.sheet_to_json(sheet,{header:1,defval:''})];
}
function chartData(){
  return ['trend','regions','products'].map(id=>{
    const el=document.getElementById(id),chart=el&&window.SpudData.Chart.getChart(el);
    if(!chart||!el.closest('#charts')||!el.checkVisibility()||!el.clientWidth||!el.clientHeight)return null;
    chart.stop();chart.update('none');
    const pixels=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    if(!pixels.some((p,i)=>i%4===3&&p))return null;
    return {type:chart.config.type,labels:chart.data.labels,values:chart.data.datasets[0]?.data};
  });
}
function chartProblem(fix,region,charts){
  for(const [i,id] of ['trend','regions','products'].entries()){
    const sums=new Map();
    for(const row of fix.input.slice(1)){
      if(region&&row[1]!==region||String(row[3]).trim()===''||!Number.isFinite(+row[3]))continue;
      sums.set(row[i],(sums.get(row[i])||0)+Number(row[3]));
    }
    const chart=charts[i],type=i?'bar':'line',labels=[...sums.keys()].sort();
    if(chart?.type!==type)return 'Draw a visible '+type+' chart on #'+id+'.';
    if(JSON.stringify(chart.labels)!==JSON.stringify(labels))return '#'+id+' expected labels '+labels.join(', ')+'.';
    if(chart.values?.length!==labels.length)return '#'+id+' has '+labels.length+' labels but '+(chart.values?.length||0)+' values.';
    for(const [j,key] of labels.entries())if(+chart.values[j]!==sums.get(key))return '#'+id+' '+key+' expected '+sums.get(key)+' but got '+chart.values[j]+'.';
  }
}
const names=['Offline startup','File import','Controls and columns','Example report','Different Excel workbook','Edge cases','Invalid data','Interactive update','Downloaded files'];
async function gradeData(browser,task,files,signal,publicOnly=false){
  const checks=new Map();
  function add(i,error){
    checks.set(i,{name:names[i],passed:!error,...(error?{error:String(error).slice(0,360)}:{})});
  }
  const dashboard=task.id==='sales-dashboard';
  for(const [index,fix] of task.fixtures.entries()){
    if(publicOnly&&index)break;
    const slot=index+3;
    try{
      await browser.website(files,signal,async(frame,errors)=>{
        const status=()=>frame.locator('#status').innerText();
        const grid=()=>frame.locator('#result tr').evaluateAll(rows=>rows.map(r=>[...r.cells].map(c=>c.innerText.trim())));
        if(!index){
          add(0,errors[0]||(!await frame.evaluate(()=>!!window.SpudData)&&'Keep vendor/spud-data.js before app.js.'));
          await frame.evaluate(intercept);
        }
        const priorIds=!index&&await frame.evaluate(()=>Array.from(document.querySelectorAll('#controls [id],#charts [id]'),e=>e.id));
        await loadSheet(frame,fix.input,index===1);
        const message=await status(),rows=await grid();
        if(index===3){
          const warned=/^Check data\./.test(message)||(await frame.locator('#issues').innerText()).trim();
          add(slot,errors[0]||(!(warned&&rows.length<2&&await frame.locator('#csv').isDisabled()&&await frame.locator('#excel').isDisabled())&&'Report invalid input and disable downloads.'));
          return;
        }
        if(!index){
          add(1,await frame.locator('#preview tbody tr').count()!==fix.input.length-1&&'Preview every sample row.');
          const ids=dashboard?['region','png']:task.id==='sales-regression'?['ads','people','discount']:[task.control];
          const missing=await frame.evaluate(ids=>ids.find(id=>!document.getElementById(id)?.getClientRects().length),ids);
          add(2,missing?(priorIds.includes(missing)?'#'+missing+' existed before the upload but disappeared. Check DOM replacements in onLoad and calculate.':'Missing visible #'+missing):JSON.stringify(rows[0])!==JSON.stringify(task.columns)&&'Use columns '+task.columns.join(', '));
        }
        async function verify(expected,changed=false){
          if(errors.length)return errors[0];
          if((await status()).startsWith('Check data.'))return status();
          const problem=difference(task.columns,expected,await grid());
          if(problem)return problem;
          if(dashboard)return chartProblem(fix,changed?task.change:null,await frame.evaluate(chartData));
          if(!changed&&fix.rejected!==undefined){
            const issues=(await frame.locator('#issues').innerText()).trim();
            if(!new RegExp('\\b'+fix.rejected+'\\b').test(issues))
              return 'Show the rejected row count '+fix.rejected+' in #issues. Found '+(issues?JSON.stringify(issues.slice(0,100)):'an empty element')+'.';
          }
        }
        add(slot,await verify(fix.expected));
        if(index)return;
        const control=frame.locator('#'+task.control);
        if(task.change===true){
          try{await control.check()}
          catch(e){
            if(!e.message.includes('did not change its state'))throw e;
            throw Error('#'+task.control+' changed to true but reset to false. Set defaults only in onLoad.');
          }
        }
        else if(task.control==='ads'){await control.fill(task.change);await control.blur()}
        else await control.selectOption(task.change);
        await frame.waitForFunction(()=>document.querySelector('#result tbody tr')||document.querySelector('#status').textContent.startsWith('Check data.'));
        let changeError=await verify(fix.changed,true);
        if(changeError){
          const value=await control.evaluate(el=>el.type==='checkbox'?el.checked:el.value).catch(()=>null);
          if(value===null)changeError='#'+task.control+' disappeared after the change. Preserve the control during calculate.';
          else if(value!==task.change)changeError='#'+task.control+' changed to '+JSON.stringify(task.change)+' but reset to '+JSON.stringify(value)+'. Set defaults only in onLoad.';
        }
        add(7,changeError);
        for(const id of dashboard?['csv','excel','png']:['csv','excel'])await frame.locator('#'+id).click();
        await frame.waitForFunction(n=>window.captured.length>=n,dashboard?3:2);
        const [csv,excel]=await frame.evaluate(exportsFromPage,dashboard);
        add(8,difference(task.columns,fix.changed,csv)||difference(task.columns,fix.changed,excel));
      });
    }catch(e){
      signal?.throwIfAborted();
      if(e.controllerUnavailable)throw e;
      const pending=index?slot:[0,1,2,3,7,8].find(i=>!checks.has(i));
      if(pending!==undefined)add(pending,e.message.split('\n')[0]);
    }
    if(!index&&(!checks.get(0)?.passed||!checks.get(1)?.passed))break;
  }
  return names.flatMap((name,i)=>publicOnly&&i>=4&&i<=6?[]:[checks.get(i)||{name,passed:false,skipped:true,error:'Blocked by an earlier check.'}]);
}
module.exports={names,gradeData,upload,difference,loadSheet};
