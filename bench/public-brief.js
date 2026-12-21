'use strict';
// Only consume the public contract. Never serialize the grader task.
function brief({prompt,examples,entry,target,data,whole,existing}){
  const site=target==='site';
  const files=data?'app.js':site?'index.html, style.css and app.js':entry;
  return [
    existing?'Update the supplied project. Keep unrelated behavior working.':site?'Build an offline website.':'Implement the requested behavior.',
    prompt.trim(),
    examples?.length?'Public examples (input → expected result)\n'+examples.map(([x,y])=>JSON.stringify(x)+' → '+JSON.stringify(y)).join('\n'):'',
    whole?'Return the complete contents of '+files+'.':'Save your changes in '+files+'. Check your work with run_tests. Fix any failing example before finishing.'
  ].filter(Boolean).join('\n\n');
}
module.exports={brief,version:'browser-english-1'};
