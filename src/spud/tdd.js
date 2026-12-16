'use strict';
const tap=require('./tap');
const {clean}=require('./events');
const {digest}=require('./revisions');

function available(tools){
  return !!tools.worker&&!!tools.contract&&['javascript','python'].includes(tools.stack);
}

// A failed command alone is not evidence of RED. Use the recorded runner
// format and require a failure attributed to the template test file.
function assertionFailure(t,r){
  if(r.status!==1||r.error)return false;
  const output=(r.stdout||'')+'\n'+(r.stderr||'');
  if(t.stack==='python')return output.split('\n').some(line=>
    line.startsWith('FAILED '+t.test+'::')&&/ - (assert |AssertionError\b|Failed: DID NOT RAISE)/.test(line));
  return output.split(/^[ \t]*not ok \d+ - /m).slice(1).some(section=>{
    const diagnostic=section.split(/^[ \t]*(?:# Subtest:|ok \d+|\.\.\.)/m)[0];
    return diagnostic.includes('/'+t.test+':')&&/\bERR_ASSERTION\b/.test(diagnostic);
  });
}

class TestFirst{
  constructor(session){
    this.session=session;
    this.tools=session.tools;
    this.template=this.tools.contract;
    this.test=this.template.test;
    this.start=this.tools.project.read(this.test);
    this.cycle=1;
    this.move('red','Write a failing assertion in '+this.test+' before implementation.');
  }
  move(phase,text){
    const from=this.phase;
    this.phase=phase;
    this.hint='TDD '+this.cycle+' · '+phase+' · '+text;
    if(this.session.inspect)this.session.emit('transition',{from:from||'scope',to:phase,cycle:this.cycle});
    this.session.emit('stage',{stage:phase,text:this.hint});
  }
  allow(name,path){
    if(!['write_file','patch','apply_diff'].includes(name)||path===this.test)return;
    if(this.phase==='red'||/^tests?\//.test(path))throw Error(this.hint+' Use '+this.test+' for tests.');
  }
  async observe(result,path,signal){
    if(!result.changed)return;
    const project=this.tools.project.snapshot();
    if(path===this.test){
      if(this.phase==='refactor'){this.cycle++;this.before=null}
      this.move('red','Checking the new assertion.');
    }
    if(this.phase==='green'){this.hint='TDD · run_tests to verify this edit.';return}
    if(this.phase==='refactor'){this.hint='TDD · recheck the refactor with run_tests.';return}
    if(project[this.test].trim()===this.start.trim()){
      this.move('red','Change '+this.test+' to exercise a new behavior.');
      return;
    }
    const run=await this.tools.worker.execute({project,command:this.template.command},signal);
    signal.throwIfAborted();
    const output=(run.stdout||'')+'\n'+(run.stderr||'');
    const failure=this.template.stack==='javascript'&&tap.failure(output);
    const detail=tap.relative(clean(run.error||failure?.text||output).slice(-750));
    if(assertionFailure(this.template,run)){
      this.before??=project;
      this.redHash=digest(project);
      this.move('green','Assertion failed. Implement the behavior, keep the test and run_tests.\n'+detail);
    }else if(run.status===0&&!run.error&&!failure){
      // A corrected test can pass after implementation. Verify it still
      // detects the original defect in a separate, disposable snapshot.
      if(path===this.test&&this.before){
        const original={...this.before,[this.test]:project[this.test]};
        if(digest(original)!==digest(project)){
          this.session.emit('stage',{stage:'red',text:'Rechecking the corrected test against the earlier implementation.'});
          const prior=await this.tools.worker.execute({project:original,command:this.template.command},signal);
          signal.throwIfAborted();
          if(assertionFailure(this.template,prior)){
            this.redHash=digest(original);
            this.move('green','The corrected test fails on the earlier implementation. Use run_tests on current files.');
            return;
          }
        }
      }
      this.move('red','No failing assertion. Strengthen '+this.test+' before changing code.');
    }else if(/ERR_MODULE_NOT_FOUND|ModuleNotFoundError|ImportError|does not provide an export named/.test(output)){
      this.move('setup','Resolve the import with a minimal stub. An assertion still needs to fail.\n'+detail);
    }else{
      this.move('red','No confirmed assertion failure. Repair the test in '+this.test+'.\n'+detail);
    }
  }
  ready(files){
    return this.phase==='refactor'||(this.phase==='green'&&digest(files)!==this.redHash);
  }
  passed(files){
    if(this.phase==='refactor')return;
    this.start=files[this.test];
    this.move('refactor','Checks passed. Refactor and recheck, add another failing test or finish.');
  }
}
module.exports={TestFirst,available,assertionFailure};
