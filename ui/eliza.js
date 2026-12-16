'use strict';
// Pages only. Never open a saved project or execute generated text.
function elizaRun(prompt,log,preview){
  const path='main.js',pick=items=>items[Math.floor(Math.random()*items.length)];
  const topic=prompt.toLowerCase();
  const word=topic.includes('potato')?'Potato':topic.includes('bye')?'Goodbye':'Hello';
  const expected='console.log('+JSON.stringify(word+'!')+');';
  let file='console.log("Hi");',turn=0;
  const project={names:[path],snapshot:()=>({[path]:file}),replace:files=>preview(file=files[path])};
  const check=()=>({ok:file===expected,text:file===expected?'Exact text matched.':'Expected '+expected,gate:'tests'});
  const schema=name=>({type:'function',function:{name}});
  const tools={project,brief:'Edit one line of JavaScript.',worker:{},contract:{required:[path],check},
    schemas:['read_file','write_file','patch','run_tests'].map(schema),alternate:schema('apply_diff'),
    execute(name,args){
      if(name==='run_tests')return check();
      if(args.path!==path)throw Error('Unknown file');
      if(name==='read_file')return {ok:true,text:file};
      if(name==='patch'&&!file.includes(args.old_str))return {ok:false,text:'No exact match.'};
      if(name==='apply_diff')args.content=SpudHarness.applyDiff(file,args.diff);
      if(!['write_file','patch','apply_diff'].includes(name))throw Error('Unsupported edit');
      const next=name==='patch'?file.replace(args.old_str,args.new_str):args.content;
      const changed=file!==next;
      preview(file=next);
      return {ok:true,changed,text:file};
    }};
  const model={
    connect:()=> 'Eliza · 0B',
    async chat(messages,schemas,signal){
      await new Promise(resolve=>setTimeout(resolve,650));
      signal.throwIfAborted();
      const last=messages.at(-1).content;
      const call=(name,args={path})=>({message:{tool_calls:[{id:'step'+(++turn),type:'function',
        function:{name,arguments:JSON.stringify(args)}}]}});
      const say=content=>({message:{content}});
      if(!turn)return call(topic.includes('test')?'run_tests':'read_file');
      if(last.includes('checks passed'))return say(pick(['Looks good to me!','I think that did it.']));
      if(last.includes('No exact match')&&pick([true,false]))return call('apply_diff',{path,diff:'@@ -1 +1 @@\n-'+file+'\n+'+expected});
      if(last.includes('No exact match'))return call('write_file',{path,content:pick([expected,'console.log("Oops");'])});
      if(last.includes('Expected')||last.includes('failed')){
        if(turn>4)return say('I am stuck on the punctuation.');
        return call('patch',{path,old_str:pick([file,'"Hello world"']),new_str:pick([expected,expected.slice(0,-1)])});
      }
      if(turn===1)return call('write_file',{path,content:pick([expected.slice(0,-1),'console.log("'+word+'");'])});
      return call('run_tests',{});
    }
  };
  preview(file);
  log('Target · '+expected);
  return new SpudHarness.Session({model,tools,maxTurns:9,sink:e=>{
    if(e.kind==='request')return;
    const line=SpudHarness.render(e);
    if(line)log(line);
  }});
}
const ElizaPanel={setup(){
  const prompt=ref('Print Potato!'),lines=ref([]),file=ref(''),running=ref(false);
  let session;
  onUnmounted(()=>session?.cancel());
  async function run(){
    lines.value=[];running.value=true;
    try{
      session=elizaRun(prompt.value,line=>lines.value.unshift(line),value=>file.value=value);
      await session.run(prompt.value);
    }catch(e){lines.value.unshift(e.message)}finally{running.value=false}
  }
  return ()=>panel('Eliza · 0B',[
    h('p','Try “hello”, “potato” or “bye”. Add “test” to start with a check. Eliza guesses from keywords and sometimes gets stuck.'),
    h('p','Real session loop, disposable main.js. Only exact text is checked. No code runs and no project files change.'),
    h('label',['Task ',h('input',{value:prompt.value,maxlength:240,disabled:running.value,onInput:e=>prompt.value=e.target.value})]),
    running.value?button('Stop',()=>session.cancel()):button('Run Eliza',run,!prompt.value.trim()),
    file.value?h('pre',file.value):null,
    h('h2','Session · newest first'),h('pre',{'aria-live':'polite'},lines.value.join('\n'))
  ]);
}};
function demoModels(chrome){
  return {setup(){
    const confirm=ref(false),active=ref(false);
    return ()=>h('div',[
      h('div',{class:'wrap'},[button('Eliza · 0B',()=>confirm.value=true),button('Browser AI',()=>active.value=false,false,'usa-button--outline')]),
      confirm.value?h('dialog',{'aria-labelledby':'disclosure',onVnodeMounted:v=>v.el.showModal(),onCancel:()=>confirm.value=false},[
        h('p',{id:'disclosure'},'Eliza is 0B parameters, is not an LLM and exercises the harness with valid but random responses'),
        button('Continue',()=>{active.value=true;confirm.value=false}),button('Cancel',()=>confirm.value=false,false,'usa-button--outline')
      ]):null,h(active.value?ElizaPanel:chrome)
    ]);
  }};
}
