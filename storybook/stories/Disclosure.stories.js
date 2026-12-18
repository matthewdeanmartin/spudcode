import {example,disclosure,feedback} from './render.js';
const {h}=window.Vue;
export default {title:'Content/Accordion'};
export const StarterSource={
  args:{initial:false},
  render:example('Optional source','Use disclosure() for a secondary reference. Press Space or Enter on the heading. Keep the task and errors visible.',args=>()=>[
    h('p','Double each input number.'),feedback('Row 2 needs an expected output.'),
    disclosure('Review starter source',[h('strong','app.js'),h('pre','function main(input) { return input }')],{initial:args.initial})
  ],'accordion',`disclosure('Review starter source', [h('pre', content)], {level: 2})`)
};
export const WorkspaceHistory={
  render:example('Workspace history','SpudCode allows up to three disclosures per screen, including nested ones. One control can reveal a whole list.',()=>()=>[
    h('p','Both checks passed.'),
    disclosure('Revision history',[h('ul',[h('li','Added public examples'),h('li','Created project')])]),
    disclosure('Session details',[h('p','Browser · JavaScript · Guided checks')])
  ],'accordion',`disclosure('Revision history', revisions)
disclosure('Session details', details)`)
};
