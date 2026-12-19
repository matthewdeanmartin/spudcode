'use strict';
// Offline comparison. Read private captures and publish only scores and timing.
// Run once after both --suite --template batches, with the tools directory first.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {costOf,published}=require('../src/spud/metrics');
const {grade}=require('../bench/cli');
const {account}=require('../bench/provider');
const models=require('../bench/results/capability-v1.json').map(r=>r.model);
const apps=['dating','kiosk','password','reader'];
const stages=['Tools now','Whole files'];
const root=path.join(__dirname,'../bench/results');
const history=published(['runs','template-runs','skill-runs','tdd-runs','suite-runs'].flatMap(f=>require('../ui/'+f+'.json')));
const latest=(app,model)=>history.findLast(r=>r.model===model&&r.app===app);
const neutral=(app,model)=>history.find(r=>r.model===model&&r.app===app&&r.revision==='S22')||latest(app,model);

async function historicalScores(dir,index,partial=false){
  const results=[];
  let sandbox;
  for(const model of models)for(const app of apps){
    const file=path.join(dir,app+'-'+model.replace('/','-')+'.json');
    if(partial&&!fs.existsSync(file))continue;
    const bytes=fs.readFileSync(file),r=account(JSON.parse(bytes));
    assert.equal(r.app,app);assert.equal(r.model,model);
    assert.equal(r.mode,'template');assert.equal(r.seconds,766);
    assert.equal(r.editingMode||'tools',index?'whole-files':'tools');
    if(index){
      assert.equal(r.toolCalls,0);
      assert.equal(r.toolsOffered.length,0);
      assert.ok(r.events.filter(e=>e.kind==='input').every(e=>!e.tools.length));
    }
    let score=r.score;
    if(score!=null&&r.rubric!=='v1'){
      assert.ok(app==='password'||app==='reader');
      // Cache the first v1 observation, including its random samples.
      const hash=crypto.createHash('sha256').update(bytes).digest('hex');
      const cache=file+'.v1-score';
      if(fs.existsSync(cache)){
        const previous=JSON.parse(fs.readFileSync(cache,'utf8'));
        assert.equal(previous.hash,hash);score=previous.score;
      }else{
        sandbox??=await require('../src/spud/tools').toolbox({mode:'sandbox',template:'python-cli'});
        const result=await grade(app,r.files,sandbox.worker.execute,undefined,false,'v1');
        assert.deepEqual(result.checks.map(c=>c.name),latest(app,model).checkNames);
        score=result.checks.filter(c=>c.passed).length;
        fs.writeFileSync(cache,JSON.stringify({hash,score}),{flag:'wx',mode:0o600});
      }
    }
    assert.ok(score===null||Number.isInteger(score)&&score>=0&&score<=9);
    const {toolCalls,elapsedMs,stopReason,providerError,noResponse}=r;
    assert.match(stopReason,/^[a-z_]+$/);
    results.push({app,model,score,originalScore:r.score,toolCalls,elapsedMs,stopReason,providerError,noResponse,
      cost:costOf(r.trace),editingMode:index?'whole-files':'tools',stage:stages[index],order:7+index});
  }
  return results;
}
// All four task differences for one model change sign together. This tests
// symmetry of the paired model totals, not 360 independent check outcomes.
function paired(rows){
  const diffs=models.map(model=>rows.filter(r=>r.model===model).reduce((n,r)=>n+r.delta,0));
  const observed=diffs.reduce((a,b)=>a+b,0);
  let extreme=0;
  for(let mask=0;mask<2**diffs.length;mask++){
    const total=diffs.reduce((sum,x,i)=>sum+((mask>>i)&1?x:-x),0);
    if(Math.abs(total)>=Math.abs(observed))extreme++;
  }
  return {pairs:rows.length,observed,diffs,p:extreme/2**diffs.length};
}
function compare(results){
  const table=[['model','task','latest_stage','latest','neutral_or_s42','tools_v1','whole_v1','tools_current','whole_current','tools_stop','whole_stop','tools_usd','whole_usd']];
  const pairs=[];
  for(const model of models)for(const app of apps){
    const [tools,whole]=stages.map(stage=>results.find(r=>r.model===model&&r.app===app&&r.stage===stage));
    const last=latest(app,model),base=neutral(app,model);
    table.push([model,app,last.revision,last.score,base.score,tools.score,whole.score,tools.originalScore,whole.originalScore,tools.stopReason,whole.stopReason,tools.cost,whole.cost]);
    pairs.push({model,app,last,base,tools,whole});
  }
  for(const [left,right] of [['last','tools'],['base','tools'],['tools','whole'],['last','whole']]){
    const cells=pairs.filter(r=>[r[left],r[right]].every(x=>!x.providerError&&!x.noResponse))
      .map(r=>({model:r.model,delta:(r[right].score??0)-(r[left].score??0)}));
    console.log(left,right,paired(cells));
  }
  fs.writeFileSync(path.join(root,'harness-trends.csv'),table.map(row=>row.join(',')).join('\n')+'\n');
  fs.writeFileSync(path.join(root,'harness-trends.json'),JSON.stringify(results,null,2)+'\n');
}
if(require.main===module)(async()=>{
  const args=process.argv.slice(2);
  if(args.length!==2)throw Error('Supply tools and whole-file suite directories');
  compare([...await historicalScores(args[0],0),...await historicalScores(args[1],1)]);
})().catch(e=>{console.error(e);process.exitCode=1});
module.exports={historicalScores,paired};

