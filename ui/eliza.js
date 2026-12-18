'use strict';
function demoModels(){
  return {setup(){
    const confirm=ref(false),error=ref('');
    return ()=>panel('Demo models',[
      h('p','Offline Pages demo. Use the installed app for OpenRouter, Ollama, llama.cpp and private recordings. Select Eliza to practice in a project. She can read files and attempt reversible comment edits. No code executes.'),button('Eliza · 0B',()=>{error.value='';confirm.value=true}),
      confirm.value?dialogFrame('Use Eliza for practice?',[
        h('h2',{id:'eliza-title'},'Use Eliza for practice?'),
        h('p',{id:'eliza-description'},'Eliza is 0B parameters, is not an LLM and exercises the harness with valid but random responses'),
        feedback(error.value),
        button('Continue',async()=>{try{await api('select',{id:'Eliza · 0B'});refreshContext();confirm.value=false;go(context.value.name?'workspace':'projects')}catch(e){error.value=e.message}}),button('Cancel',()=>confirm.value=false,false,'usa-button--outline')
      ],{close:()=>confirm.value=false}):null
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
