import {example,feedback} from './render.js';

export default {title:'Feedback/Inline alerts'};
const alertStory=(title,kind,guide,text)=>({
  args:{message:text,heading:title},
  render:example(title,guide,args=>()=>feedback(args.message,kind,args.heading),'alert',`feedback(message, '${kind}', heading)`)
});
export const ErrorAlert=alertStory('Examples could not be saved','error','Use feedback(message) beside the task that failed. Keep recovery instructions visible.','Fix the JSON in row 2 and save again. Your earlier examples are unchanged.');
export const Warning=alertStory('Model unavailable','warning','Use a warning when the user can still proceed.','You can edit files now. Start your model server to continue the task.');
export const Success=alertStory('Project saved','success','Announce a completed action politely and keep keyboard focus where it was.','You can open this project again from Projects.');
export const Information=alertStory('Working locally','info','Keep routine status updates brief.','This project runs in the current browser tab.');
