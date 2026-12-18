// Use the installed app's Vue runtime and the same helpers as ui/shell.js.
const {h,createApp}=window.Vue;
export const {button,feedback,modal,disclosure}=window.SpudUI.components(window.Vue);
export function example(title,guide,component,docs,usage){
  return args=>{
    const root=document.createElement('div');
    createApp({setup(){
      const draw=component(args);
      return ()=>h('main',{class:'wrap panel'},[
        h('h1',title),h('p',guide),
        h('section',{'aria-label':'Example',style:'margin-block:1.5rem'},draw()),
        h('h2','Usage'),
        h('pre',{style:'white-space:pre-wrap;overflow-wrap:anywhere;background:#f0f0f0;padding:1rem'},h('code',usage)),
        h('p',[h('a',{href:'https://designsystem.digital.gov/components/'+docs+'/',target:'_blank',rel:'noreferrer'},'Read USWDS guidance ↗')])
      ]);
    }}).mount(root);
    return root;
  };
}
