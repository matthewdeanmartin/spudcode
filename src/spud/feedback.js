'use strict';
const {createHash}=require('node:crypto');

// Match only comparable public observations. Never key on the generated hint.
function evidence(r,stdin){
  const bytes=s=>typeof s==='string'?Buffer.byteLength(s):undefined;
  return {stdinBytes:bytes(stdin),stdoutBytes:bytes(r.stdout),stderrBytes:bytes(r.stderr),
    timeout:r.error==='ETIMEDOUT',truncated:r.truncated||undefined};
}
function comparison(id,expected,actual){
  const lines=s=>s?s.split('\n').length:0;
  return {id,expectedLines:lines(expected),actualLines:lines(actual),
    digest:createHash('sha256').update(actual).digest('hex')};
}
function mention(text,names){
  // Only a hint. Never dispatch text, including examples in markdown.
  return names.find(n=>text?.includes(n)&&
    (text.includes('"'+n+'"')||text.includes(n+'(')||text.includes("'"+n+"'")));
}
function invocationHint(name,schemas){
  const fn=schemas.find(s=>s.function.name===name)?.function;
  if(!fn)return '';
  const fields=fn.parameters?.required||[];
  return 'No tool ran in your last reply. Invoke '+name+' through the tool interface with '+
    (fields.length?fields.join(', '):'{}')+'. Text or code blocks do not invoke tools.';
}
class Feedback {
  constructor(){
    this.outcomes=new Map();
    this.invalid=new Map();
    this.read=new Set();
    this.failures=0;
  }
  arguments(name,error,schema,project,names,early=false){
    if(!error){this.invalid.delete(name);return ''}
    const {field,reason,path}=error;
    if(!field||!schema)return '';
    const key=field+'/'+reason,prior=this.invalid.get(name);
    const count=prior?.key===key?prior.count+1:1;
    this.invalid.set(name,{key,count,error});
    if(field==='gate'&&schema.parameters?.properties?.gate?.enum)
      return count===1?'':'Choose one gate per call. Use {"gate":"stability","repeat":3} or one of '+schema.parameters.properties.gate.enum.join(', ')+'.';
    const saved=path&&project?.names.includes(path);
    const prefix='Call rejected before execution.'+(saved?' '+path+' already exists.':'');
    if(count===1&&!early)return prefix;
    if(count>2)return '';
    const {required=[],properties}=schema.parameters;
    const shape=Object.fromEntries(required.map(k=>[k,k==='path'&&saved?path:
      properties[k].type==='integer'?1:properties[k].type==='boolean'?false:'<'+k+'>']));
    const alternative=name==='write_file'&&saved&&this.read.has(path)&&names.includes('patch')?
      ' Or patch a unique exact match.':'';
    return prefix+' Send one object. Replace placeholders with actual values. '+JSON.stringify(shape)+alternative;
  }
  observe(name,args,result,tools,remaining,turn){
    if(result.changed){
      this.lastEdit=turn;
      this.diagnostic=null;
      this.failures=0;
      this.read.delete(args.path);
      return '';
    }
    if(name==='read_file'&&result.ok)this.read.add(args.path);
    const {sample,execution}=result;
    const test=name==='run_tests'||name==='run_gate'||result.routed==='run_tests';
    const key=sample?.id??(test?'check/'+(args.gate||'tests'):execution?name+'/'+JSON.stringify(args):null);
    let hint='';
    if(key){
      const history=this.outcomes.get(key)||[];
      const outcome=result.ok?'pass':execution?.timeout?'timeout':
        result.exit===0&&sample&&!execution?.truncated?'mismatch/'+sample.digest+'/'+(result.stderrCause||''):
        result.exit+'/'+result.text.slice(-512);
      const prev=history.at(-1);
      history.push(outcome);
      if(history.length>4)history.shift();
      this.outcomes.set(key,history);
      if(result.ok){
        if(this.diagnostic?.key===key)this.diagnostic=null;
        if(sample||test)this.failures=0;
        return '';
      }
      if(test||execution?.timeout===false&&result.exit!==0&&tools.project?.names?.some(p=>result.text.includes(p))){
        const raw=(result.diagnostic||result.text).trim();
        const cause=raw.split('\n').find(s=>/\w*Error:|FAILED |^not ok |Public CLI examples failed/.test(s))||raw;
        const text=cause.slice(0,190);
        if((test||!this.diagnostic)&&(key!==this.diagnostic?.key||text!==this.diagnostic.text))this.diagnostic={key,text};
      }
      if(history.length===4&&history[0]===history[2]&&history[1]===outcome&&prev!==outcome&&!history.includes('pass'))
        hint='The last four checks alternate between two failures. Inspect an intermediate result.';
      else if(prev==='pass')hint='This check passed previously. Compare the last working version.';
      else if(prev===outcome&&history.at(-3)!==outcome)hint='Same outcome twice. Check the inputs before revising again.';
      else if(prev===outcome&&history.at(-3)===outcome&&history.at(-4)!==outcome)
        hint='Three identical outcomes. Inspect an intermediate value or isolate the failing step.';
      if(result.stderrCause&&history.length<=3)
        hint='Check stderr first. '+result.stderrCause;
      else if(sample&&!execution?.stderrBytes&&result.exit===0&&execution?.stdoutBytes===0&&!execution.truncated&&execution.stdinBytes===0&&sample.expectedLines>0&&history.length<=3)
        hint+=' stdin is empty. Check how the command reads '+(sample.file||'the input file')+'.';
    }
    if(result.ok)return '';
    this.failures++;
    if(name==='bash'&&result.exit===126&&/permission denied/i.test(result.text)&&tools.worker){
      const runtime={python:'python3',javascript:'node',ruby:'ruby',bash:'bash',powershell:'pwsh'}[tools.stack];
      hint='Permission changes disappear after each shell call. '+(runtime?'Invoke the saved script using '+runtime+' or run with argv.':'Use the configured runtime.');
    }
    if(name==='run'&&/No such file|FileNotFoundError|ENOENT/.test(result.text)&&tools.worker){
      hint='Use argv for script arguments and fixtures for temporary data files in the same run. Check the relative filename.';
    }else if((result.issue==='layout'||result.issue==='absent'||/Cannot find module|No such file/.test(result.text))&&
      /test|spec/i.test(args.path||args.command||'')){
      const files=tools.project?.names||[];
      const tests=files.filter(f=>/test|spec/i.test(f));
      if(tests.length)hint='Saved test paths include '+tests.slice(0,3).join(', ')+'.'+
        (tools.worker?' Shell writes are temporary.':'')+(tools.schemas.some(s=>s.function.name==='run_tests')?' Use run_tests.':'');
    }
    if(this.diagnostic&&this.diagnostic.key!==key&&this.failures>=2&&!this.diagnostic.shown){
      this.diagnostic.shown=true;
      hint+='\nEarlier unresolved diagnostic from this revision: '+this.diagnostic.text;
    }
    if(!this.warned&&this.failures>=3&&remaining<=5&&remaining>0){
      this.warned=true;
      hint+=' At most '+remaining+' more model turns.'+(this.lastEdit?' Last saved edit on turn '+this.lastEdit+'.':'');
    }
    return hint.trim();
  }
}
module.exports={Feedback,evidence,comparison,mention,invocationHint};
