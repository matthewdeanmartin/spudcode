'use strict';
// Never call a model during review. Retain the original capture, including its grade.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {templates,create}=require('../ui/applets');
const {grade}=require('./applet-grader');
const root=path.resolve(__dirname,'../.smallcode/benchmarks');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function read(file){
  const bytes=fs.readFileSync(file);
  const r=JSON.parse(bytes);
  if(r.mode!=='applet'||!fs.existsSync(file+'.review'))return r;
  const stat=fs.lstatSync(file+'.review');
  if(!stat.isFile()||stat.nlink!==1||stat.size>1048576)return r;
  const review=JSON.parse(fs.readFileSync(file+'.review','utf8'));
  if(review.hash!==digest(bytes))return r;
  return {...r,originalScore:r.score,score:review.score,rubric:review.rubric,details:review.details};
}
function files(dirs){
  return dirs.flatMap(dir=>{
    if(!/^spud-applets-(docker|page|web|wasm|python)-[\w-]+$/.test(dir))throw Error('Expected a campaign directory name');
    const parent=path.join(root,dir);
    if(!fs.lstatSync(parent).isDirectory())throw Error('Expected a real directory');
    return fs.readdirSync(parent,{withFileTypes:true}).filter(f=>f.isFile()&&f.name.endsWith('.json')).map(f=>path.join(parent,f.name));
  });
}
const infrastructure=msg=>/Target page, context or browser has been closed|Page crashed|Failed to fetch|Worker failed/i.test(msg||'');
async function review(dirs){
  const queue=files(dirs).filter(file=>{
    const r=read(file);
    return r.score!=null&&(r.target==='page'&&r.rubric==='applet-v1'||infrastructure(r.details.failure)||
      r.target==='python'&&r.originalScore==null&&/Worker timed out/.test(r.details.failure));
  });
  if(!queue.length)return;
  const browser=await require('./applet-browser').open();
  try{
    for(const file of queue){
      const bytes=fs.readFileSync(file);
      const r=JSON.parse(bytes);
      const {target,task,files}=r;
      const entry=templates[target].entry;
      const source=create(task,target,files).project.read(entry);
      const page=await browser.create(target);
      let checks=[],failure;
      try{checks=await grade(task,inputs=>page.execute({inputs,files,source}))}
      catch(e){if(infrastructure(e.message))throw e;failure=e.message.slice(-500)}
      finally{await page.close()}
      const score=r.initial[entry]===source?0:checks.filter(c=>c.passed).length;
      const review={hash:digest(bytes),score,rubric:target==='page'?'applet-form-v2':r.rubric,
        details:{checks,failure,summary:failure||score+'/9'}};
      fs.writeFileSync(file+'.review',JSON.stringify(review),{flag:'wx',mode:0o600});
      console.log(path.basename(file),r.score,'->',score);
    }
  }finally{await browser.close()}
}
module.exports={files,read,infrastructure,review};
if(require.main===module)review(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
