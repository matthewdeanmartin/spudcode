import {example,feedback} from './render.js';
const {h,ref}=window.Vue;
const {density}=window.SpudUI.components(window.Vue);
export default {title:'Projects/Task and session'};

export const TaskAndExamples={
  args:{json:false},
  render:example('Task and examples','Edit a value and switch formats. Try invalid JSON. This uses the project editor from ui/new-project.js.',args=>{
    const draft=ref(window.functionDraft({prompt:'Double the input.',examples:[[2,4],[7,14]]},'guided',args.json));
    return ()=>window.functionFields(draft.value,'web');
  },'text-input',`const draft = ref(functionDraft(spec))
return () => functionFields(draft.value, 'web')`)
};
export const Transcript={
  render:example('Transcript detail','Use density(full) once for a long list. Keep failures visible in both views.',()=>{
    const full=ref(false);
    return ()=>[density(full),h('p','Added a doubling function to app.js.'),
      full.value?h('pre','function main(x) { return x + 2 }'):null,
      feedback('Check failed. Expected 14 for input 7 and received 9.'),
      full.value?h('p','One of two examples passed.'):null];
  },'button-group',`const full = ref(false)
return () => [density(full), ...transcriptRows(events, full.value)]`)
};
