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
    this.failures=new (require('./recovery').FailureTracker)();
    this.tools=session.tools;
    this.template=this.tools.contract;
    this.test=this.template.test;
    this.start=this.tools.project.read(this.test);
    this.cycle=1;
    this.drafts=new Map();
    this.schema={type:'function',function:{
      name:'apply_draft',description:'Apply a held implementation edit after a failing assertion. Use the original path.',
      parameters:{type:'object',properties:{path:{type:'string'}},required:['path'],additionalProperties:false}
    }};
    this.move('red','Write a failing assertion in '+this.test+' before implementation.');
  }
  move(phase,text){
    const from=this.phase;
    this.phase=phase;
    this.hint='TDD '+this.cycle+' · '+phase+' · '+text;
    if(phase==='green'&&this.drafts.size)this.hint+='\nUse apply_draft for held edits: '+[...this.drafts.keys()].join(', ');
    if(this.session.inspect)this.session.emit('transition',{from:from||'scope',to:phase,cycle:this.cycle});
    this.session.emit('stage',{stage:phase,text:this.hint});
  }
  resolve(name,args){
    const {path}=args;
    if(name==='apply_draft'){
      const draft=this.drafts.get(path);
      if(!draft)throw Error('No draft for this path.');
      if(this.phase!=='green')throw Error(this.hint);
      if(this.tools.project.snapshot()[path]!==draft.base)throw Error('Source changed. Read the current file and edit it directly.');
      return draft;
    }
    if(!['write_file','patch','apply_diff'].includes(name)||path===this.test)return {name,args};
    if(typeof path!=='string'||/^tests?\//.test(path))throw Error('Use '+this.test+' for tests.');
    if(this.phase==='red'){
      if(this.drafts.size>=8&&!this.drafts.has(path))throw Error('Draft limit reached. '+this.hint);
      this.drafts.set(path,{name,args,base:this.tools.project.snapshot()[path]});
      throw Error('Draft held for '+path+'. No file changed. '+this.hint+' Then call apply_draft with this path.');
    }
    return {name,args};
  }
  async observe(result,path,signal){
    if(!result.changed)return;
    const project=this.tools.project.snapshot();
    const draft=this.drafts.get(path);
    if(this.phase==='setup'&&draft?.name==='write_file')draft.base=project[path];
    else this.drafts.delete(path);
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
    let detail=tap.relative(clean(run.error||failure?.text||output).slice(-750));
    if(assertionFailure(this.template,run)){
      this.failures.key=null;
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
      detail=this.failures.hint('red',detail,digest(project))+detail;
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
