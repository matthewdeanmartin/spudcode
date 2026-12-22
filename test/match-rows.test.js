'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const Papa=require('papaparse');
const {main,verdict}=require('../examples/job-match/match.cjs');
const {rank,blocks,words}=require('../ui/reader-rank');

test('pasted job text becomes headings, bullets and paragraphs without losing words',()=>{
  const text='The Opportunity: Build tools for\r\nanalysts. You Have:_x000D_\n• 5 years of C#•Python\n\nNice If You Have:\n- .NET';
  const out=blocks(text);
  assert.deepEqual(out.map(b=>b.type),['text','heading','item','item','heading','item']);
  assert.equal(out[0].text,'The Opportunity: Build tools for analysts.');
  assert.deepEqual(words(out.map(b=>b.text).join(' ')),words(text.replace('_x000D_','')));
});
test('ranking prefers rare shared skills over long generic text',()=>{
  const rows=['Accountant for ledgers and audits','Python developer with Django','Manager of projects '+'and people '.repeat(200)];
  const r=rank(rows,'I write Python and Django services and manage projects');
  assert.equal(r.indexOf(r.toSorted((a,b)=>b.score-a.score)[0]),1);
  assert.deepEqual(r[1].words.toSorted(),['django','python']);
});
test('requirements must come from the job and proof must come from the resume',()=>{
  const r=verdict({requirements:[{need:'Python',evidence:'Ten years of Python',met:true},{need:'Clearance',evidence:'Active TS/SCI',met:true},{need:'AWS',evidence:'',met:false},{need:'(Not explicitly listed but implied)',evidence:'',met:false},{need:'Kubernetes',evidence:'',met:false}]},
    'Ten years of Python.','Python, AWS and a clearance');
  assert.throws(()=>verdict({requirements:[]},'Python','Python'),/no requirements/);
  assert.deepEqual(r,{met:['Python'],missing:['Clearance','AWS']});
});
test('matching stays on loopback, resumes saved rows and keeps every original column',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'spud-match-'));
  let calls=0;
  const server=http.createServer(async(req,res)=>{
    let raw='';for await(const part of req)raw+=part;
    if(req.method==='GET')return res.end(JSON.stringify({data:[{id:'tiny'}]}));
    calls++;
    const python=JSON.parse(raw).messages[1].content.split('JOB DESCRIPTION')[1].includes('Python');
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({requirements:[{need:python?'Write Python':'File papers',evidence:python?'Python':'',met:python}]})}}]}));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const jobs=path.join(dir,'jobs.csv'),resume=path.join(dir,'resume.txt');
    fs.writeFileSync(jobs,Papa.unparse([['Job Title','City','Description'],['Clerk','Springfield','File\npapers '.repeat(9)],['Coder','Springfield','Write Python\nall day '.repeat(9)],['Coder','Dayton','Write Python '.repeat(9)]]));
    fs.writeFileSync(resume,'I know Python.');
    const args=[jobs,'--about',resume,'--where','city=springfield','--endpoint','http://127.0.0.1:'+server.address().port+'/v1'];
    const out=await main(args,()=>{});
    const rows=Papa.parse(fs.readFileSync(out,'utf8').replace('\ufeff',''),{header:true}).data;
    assert.deepEqual(rows.map(r=>[r['Job Title'],r.Fit]),[['Coder','1 of 1'],['Clerk','0 of 1']]);
    assert.match(rows[0].Description,/Python\nall day/);
    await main(args,()=>{});
    assert.equal(calls,2);
    for(const url of ['https://openrouter.ai/api/v1','http://10.0.0.5:8080/v1','http://localhost.example.com:80/v1'])
      await assert.rejects(main([...args.slice(0,-1),url],()=>{}),/127\.0\.0\.1/);
  }finally{server.close();fs.rmSync(dir,{recursive:true,force:true})}
});
