'use strict';
pages.home={setup(){
  const {durations}=window.datasetSpud;
  const dialog=ref(null),busy=ref(false),error=ref('');
  async function practice(){
    busy.value=true;error.value='';
    try{
      const {items}=await api('projects');
      const names=new Set(items.map(p=>p.name.toLowerCase()));
      let name='Practice review';
      for(let i=2;names.has(name.toLowerCase());i++)name='Practice review '+i;
      await api('switch',{name,id:'python-cli'});
      await api('select',{id:'Eliza · 0B'});
      await refreshContext();
      dialog.value.close();go(routes.filePath(name));
    }catch(e){error.value=e.message}finally{busy.value=false}
  }
  return ()=>h('main',{class:'wrap demoHome'},[
    h('section',{class:'demoIntro'},[
      h('div',[
        h('h1','Build small apps with small language models'),
        h('p','SpudCode gives a coding model files to edit and a sandbox to test in. Try several models on the same task, then keep working on the result you like.'),
        button('Try a file review',()=>dialog.value.showModal()),
        h('p',{class:'practiceNote'},'Practice here with a simulated assistant. No account or installation required.'),
        h('a',{href:'./docs/install.html'},'Install SpudCode')
      ]),
      h('figure',[
        h('video',{controls:true,playsinline:true,preload:'none',poster:'./docs/media/tip.png',src:'./docs/media/tip.webm','aria-label':'Build and try a tip calculator'}),
        h('figcaption',['Granite tip calculator · '+durations.tip+' seconds · model response replayed · ',h('a',{href:'./docs/tour.html#tip'},'Follow the steps')])
      ])
    ]),
    h('section',{class:'homeLessons'},[
      h('h2','Learn by doing'),
      h('div',[
        ['python','Run a Python applet','Check a result in your browser.'],
        ['compare','Compare two solutions','See how two attempts handled the same task.'],
        ['continue','Keep a benchmark solution','Turn the recorded files into a project you can edit.']
      ].map(([id,label,note])=>h('a',{href:'./docs/tour.html#'+id},[
        h('img',{alt:'',src:'./docs/media/'+id+'.png',loading:'lazy'}),h('strong',label),h('span',note+' · '+durations[id]+' seconds')
      ]))),
      h('a',{href:'./docs/tour.html'},'Browse all walkthroughs')
    ]),
    h('dialog',{ref:dialog,'aria-labelledby':'practiceTitle'},[
      h('h2',{id:'practiceTitle'},'Review a sample Python file'),
      h('p','Eliza simulates a coding assistant with scripted replies. This demo stores a new sample in this browser and never executes project code.'),
      h('p','Choose Review beside the file, then Send task. Look for the file read in the conversation.'),
      error.value?h('p',{role:'alert'},error.value):null,
      button('Open sample',practice,busy.value),button('Cancel',()=>dialog.value.close(),busy.value,'usa-button--outline')
    ])
  ]);
}};
pages.models=demoModels();
mount();
