'use strict';
pages.home={setup(){
  const {durations,runs,results}=window.datasetSpud;
  const features=[
    ['baseline-8','Qwen 3 14B','Watch Qwen build a blog, then try publishing a post and adding a comment.',
      'Try the generated blog. This preview keeps posts in memory and displays visitor input as text. Closing it clears your changes.'],
    ['kiosk-10','Qwen 3.5 9B','Qwen passed all nine storage checks. Did the page work?',
      'Screenshot of the generated page. The form appeared, but a missing JavaScript export prevented publishing. The nine checks covered storage only.'],
    ['baseline-0','Qwen 3.5 9B','The same model tried the blog without guidance. It passed eight storage checks.',
      'The blank screenshot is the real result. The code tried to update the post list before creating it, so the page never rendered.'],
    ['dating-24','LFM 3 1.7B','See a small model patch a Python game after a failed test.',
      'This Python program scores three choices. Here is the recorded input and output for the first check.']
  ].map(([id,label,story,note])=>({run:runs.find(r=>r.id===id),label,story,note}));
  const selected=ref(features.find(f=>f.run.id===routeParams().recording)||features[0]);
  const preview=ref(false);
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
  return ()=>{
    const {run,story,note}=selected.value,result=results[run.id];
    return h('main',{id:'main',tabindex:-1,class:'wrap demoHome'},[
    h('section',{class:'demoIntro'},[
      h('div',[
        h('h1','Build small apps with small language models'),
        h('p','Watch a real model write files, run tests and fix mistakes. No installation, account or API key required.'),
        h('a',{class:'usa-button',href:'./docs/install.html'},'Install SpudCode'),
        h('p',{class:'practiceNote'},'Want to try the controls? Practice with Eliza, a simulated assistant.'),
        button('Try a file review',()=>dialog.value.showModal(),false,'usa-button--outline')
      ]),
      h('section',{class:'featuredRun'},[
        h('h2','Replay a real session'),
        choice('Recording',run.id,features.map(({run:r,label:l})=>[r.id,[l,challenge(r.app),r.mode,scoreText(r)].join(' · ')]),
          id=>selected.value=features.find(f=>f.run.id===id)),
        h('p',story),
        h(window.replay,{key:run.id,run,featured:true,paused:preview.value}),
        button(result.site?'Try the website':result.image?'See the generated website':'See program output',()=>preview.value=true),
        link(recordingPath(run,true),'Open full timeline in Session viewer'),
        h('p',{class:'practiceNote'},'Recorded on OpenRouter · '+duration(run.elapsedMs)+' · '+run.toolCalls+' tool calls. Playback advances one event at a time. Source and private messages are omitted.')
      ])
    ]),
    h('section',{class:'homeLessons demoIntro'},[
      h('div',[h('h2','See the finished app'),h('p','Watch Granite build a tip calculator in the browser sandbox.')]),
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
    preview.value?dialogFrame('Replay result',[
      h('div',{class:'modalHeading'},[h('h2',challenge(run.app)+' · '+selected.value.label),
        button('Close preview',()=>preview.value=false,false,'usa-button--outline')]),
      h('p',note),
      result.site?h('iframe',{title:'Generated kiosk blog',sandbox:'allow-scripts allow-forms',src:result.site,referrerpolicy:'no-referrer'}):
        result.image?h('img',{src:result.image,alt:result.alt}):[h('h3','Input'),h('pre',result.input),h('h3','Output'),h('pre',result.output)]
    ],{cls:'replayResult',close:()=>preview.value=false}):null,
    dialogFrame('Try a file review',[
      h('h2',{id:'practiceTitle'},'Review a sample Python file'),
      h('p','Eliza simulates a coding assistant with scripted replies. This demo stores a new sample in this browser and never executes project code.'),
      h('p','Choose Review beside the file, then Send task. Look for the file read in the conversation.'),
      feedback(error.value),
      button('Open sample',practice,busy.value),button('Cancel',()=>dialog.value.close(),busy.value,'usa-button--outline')
    ],{element:dialog})
  ]);
  };
}};
pages.models=demoModels();
mount();
