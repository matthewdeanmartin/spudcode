import {example,button,feedback,modal} from './render.js';
const {toolPanel}=window.SpudUI.components(window.Vue);
const {h,ref}=window.Vue;
export default {title:'Actions/Buttons and dialogs'};
export const Toolbar={
  args:{busy:false},
  render:example('Project actions','Use button() for actions. Link to destinations. Give the main action visual priority.',args=>{
    const result=ref('');
    return ()=>[toolPanel('',[
      button('Run checks',()=>result.value='Both public examples passed.',args.busy),
      button('Clear result',()=>result.value='',!result.value,'usa-button--outline'),
      h('a',{href:'https://designsystem.digital.gov/components/button/'},'Button guidance')
    ]),feedback(result.value,'success')];
  },'button',`toolPanel('', [
  button('Run checks', run, busy),
  button('Clear result', clear, !result, 'usa-button--outline')
])`)
};
export const SessionTitle={
  args:{existing:'',discard:false},
  render:example('Name a session','Use SpudUI.sessionTitle for new sessions and renames. Try a blank title, Enter and Escape.',args=>{
    const saved=ref('');
    return ()=>[button(args.existing?'Rename session':'New session',async()=>{
      const name=await window.SpudUI.sessionTitle({current:args.existing||undefined,discard:!args.existing&&args.discard});
      if(name)saved.value=name;
    }),feedback(saved.value,'success')];
  },'modal',`const title = await SpudUI.sessionTitle({current, discard})
if (title === null) return`)
};
export const DiscardDraft={
  render:example('Discard unsent work','Ask before losing a draft. Cancel receives initial focus. This example uses fictional data.',()=>{
    const result=ref('');
    return ()=>[button('Switch projects',async()=>{
      const accepted=await window.SpudUI.decide({title:'Switch projects?',message:'Switching to Budget discards your unsent message.',action:'Discard and switch'});
      result.value=accepted?'Opened Budget.':'Draft kept.';
    }),feedback(result.value,'info')];
  },'modal',`if (await SpudUI.decide({title, message, action})) switchProject()`)
};
export const ExportOptions={
  render:example('Export options','Use modal() for a short choice. Keep long workflows on their own pages.',()=>{
    const open=ref(false),result=ref('');
    const close=()=>open.value=false;
    return ()=>[button('Export artifact',()=>open.value=true),feedback(result.value,'success'),
      open.value?modal('Export artifact',close,[
        h('p','Review generated code before running it outside the preview.'),
        button('Choose source ZIP',()=>{result.value='Selected ZIP.';close()})
      ]):null];
  },'modal',`open.value ? modal('Export artifact', close, children) : null`)
};
