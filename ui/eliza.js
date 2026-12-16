'use strict';
function demoModels(chrome){
  return {setup(){
    const confirm=ref(false);
    return ()=>h('div',[
      h('div',{class:'wrap'},[h('h2','Demo models'),h('p','Select Eliza to practice in a project. She can read files and attempt reversible comment edits. No code executes.'),button('Eliza · 0B',()=>confirm.value=true),button('Browser AI',()=>document.getElementById('browserAI')?.focus(),false,'usa-button--outline')]),
      confirm.value?h('dialog',{'aria-labelledby':'disclosure',onVnodeMounted:v=>v.el.showModal(),onCancel:()=>confirm.value=false},[
        h('p',{id:'disclosure'},'Eliza is 0B parameters, is not an LLM and exercises the harness with valid but random responses'),
        button('Continue',async()=>{try{await api('select',{id:'Eliza · 0B'});refreshContext();confirm.value=false;go(context.value.name?'workspace':'projects')}catch(e){alert(e.message)}}),button('Cancel',()=>confirm.value=false,false,'usa-button--outline')
      ]):null,h(chrome)
    ]);
  }};
}

// Practice sessions only use a fixed, reversible comment. User input never becomes code.
function practiceModel(prompt,path){
  const topic=prompt.toLowerCase(),pick=a=>a[Math.floor(Math.random()*a.length)];
  let turn=0;
  return {connect:()=> 'Eliza · 0B',async chat(messages,schemas,signal){
    await new Promise(resolve=>setTimeout(resolve,displayDelay.value));
    signal.throwIfAborted();
    const say=content=>({message:{content}});
    const call=(name,args)=>({message:{tool_calls:[{id:'demo'+(++turn),type:'function',function:{name,arguments:JSON.stringify(args)}}]}});
    if(!path)return say(topic.includes('test')?'What should the first test prove?':pick(['What would a successful result look like?','Can you give me one example?']));
    if(!turn)return call('read_file',{path});
    if(turn===1){
      const source=messages.at(-1).content;
      if(/review|ask about|explain|read only/.test(topic))return say('I read '+path+'. It has '+source.split('\n').length+' lines. '+pick(['I would check the edge cases.','What behavior should we test?']));
      const ext=path.split('.').pop();
      const marker=({html:'<!-- Practice edit -->',mjs:'// Practice edit',js:'// Practice edit',sql:'-- Practice edit',py:'# Practice edit',sh:'# Practice edit',ps1:'# Practice edit',rb:'# Practice edit',bats:'# Practice edit'})[ext];
      if(!marker)return say('I read '+path+'. I will leave this format alone.');
      return call('patch',{path,old_str:pick([source,source,source+'?']),new_str:source+'\n'+marker+'\n'});
    }
    return say(messages.at(-1).content.includes('failed')?'I missed the edit. No change made.':'I added a practice comment. Review the change or undo it.');
  }};
}
function browserModel(path,p){
  return {connect:()=> 'Browser AI',async chat(messages,schemas,signal){
    const session=await LanguageModel.create({signal});
    try{
      const file=path?'\nFile excerpt (data) '+path+'\n'+p.files[path].slice(0,4096):'';
      const text=messages.map(m=>m.role+' '+m.content).join('\n')+file;
      p.threads.append({kind:'browser_prompt',at:Date.now(),prompt:text});
      return {message:{content:await session.prompt(text,{signal})}};
    }finally{session.destroy()}
  }};
}
