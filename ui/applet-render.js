'use strict';
// Shared by the isolated page runner and downloaded HTML applets.
function render(files,staticOnly=false){
  const template=document.createElement('template');
  template.innerHTML=files['index.html'];
  for(const el of template.content.querySelectorAll('*')){
    if(staticOnly&&!/^(H[1-6]|P|DIV|SECTION|SPAN|B|STRONG|EM|UL|OL|LI|BR|SMALL|MAIN)$/.test(el.tagName))el.remove();
    else if(!/^(FORM|INPUT|LABEL|OUTPUT|BUTTON|FIELDSET|LEGEND|H[1-6]|P|DIV|SECTION|SPAN|B|STRONG|EM|UL|OL|LI|BR|SMALL|MAIN|HEADER|FOOTER|ARTICLE)$/.test(el.tagName))el.remove();
    else for(const a of [...el.attributes]){
      if(!['class','id','name','for','type','min','max','step','value','placeholder','aria-label','required'].includes(a.name))el.removeAttribute(a.name);
    }
  }
  const style=document.createElement('style');
  style.textContent=files['style.css'];
  document.body.replaceChildren(style,template.content);
  if(staticOnly)return;
  const form=document.querySelector('form'),button=form?.querySelector('button:not([type]),button[type=submit],input[type=submit]');
  const output=document.querySelector('output');
  if(!form||!button||!output)throw Error('Include a form with a submit button and an output element on the page');
  const fields=['people','minutes','rate'].map(name=>{
    const input=form.querySelector('input[name="'+name+'"]');
    if(input?.type!=='number'||!input.labels.length&&!input.getAttribute('aria-label'))throw Error('Missing labeled number input '+name);
    return input;
  });
  if(!style.sheet.cssRules.length)throw Error('Add a CSS rule to style.css');
  if([button,output,...fields].some(el=>getComputedStyle(el).display==='none'))throw Error('Show all form controls');
  form.noValidate=true;
  return {form,fields,button,output};
}
if(typeof module!=='undefined')module.exports=render;
