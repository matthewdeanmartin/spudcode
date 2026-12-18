'use strict';
// Also loaded by Browser Studio, which has no Vue runtime.
window.SpudUI=(()=>{
  let serial=0;
  function decide({title,message,action,field,destructive=true}){
    const id='decision-'+ ++serial;
    function element(parent,tag,cls,text){
      const el=document.createElement(tag);
      el.className=cls;
      if(text)el.textContent=text;
      parent.append(el);
      return el;
    }
    const dialog=element(document.body,'dialog','usa-modal');
    const form=element(dialog,'form','usa-modal__main');
    element(form,'h2','usa-modal__heading',title).id=id;
    dialog.setAttribute('aria-labelledby',id);
    if(message){
      element(form,'p','',message).id=id+'-description';
      dialog.setAttribute('aria-describedby',id+'-description');
    }
    let input;
    if(field){
      element(form,'label','usa-label',field.label).htmlFor=id+'-input';
      input=element(form,'input','usa-input');
      input.id=id+'-input';
      input.maxLength=field.maxLength;
      input.value=field.value||'';
      input.required=true;
    }
    const footer=element(form,'div','usa-modal__footer');
    const submit=element(footer,'button','usa-button'+(destructive?' usa-button--secondary':''),action);
    submit.type='submit';
    const cancel=element(footer,'button','usa-button usa-button--outline','Cancel');
    cancel.type='button';
    const dismiss=()=>dialog.close();
    cancel.onclick=dismiss;
    if(input){
      input.oninput=()=>submit.disabled=!input.value.trim();
      input.oninput();
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(!submit.disabled)dialog.close('accepted');
    };
    return new Promise(resolve=>{
      dialog.onclose=()=>{
        window.removeEventListener('hashchange',dismiss);
        dialog.remove();
        resolve(dialog.returnValue==='accepted'?(input?input.value.trim():true):null);
      };
      window.addEventListener('hashchange',dismiss);
      (input||cancel).autofocus=true;
      dialog.showModal();
      input?.select();
    });
  }

  function sessionTitle({current,discard=false}={}){
    const rename=current!==undefined;
    return decide({
      title:rename?'Rename session':'New session',
      message:discard?'Creating a session discards your unsent message.':'Sessions share project files and keep separate conversation histories.',
      field:{label:'Session title',maxLength:80,value:current},
      action:rename?'Save title':discard?'Discard and create':'Create session',destructive:discard
    });
  }

  function components({h,ref}){
    const button=(title,onClick,disabled=false,cls='')=>h('button',{type:'button',onClick,disabled,class:['usa-button',cls]},title);
    // Compact controls keep native file, checkbox and range widget semantics.
    function formControl(tag,props={},children){
      const native=['file','checkbox','range','radio','hidden'].includes(props.type);
      return h(tag,{...props,class:[native?'':'usa-'+tag,props.class]},children);
    }
    const toolPanel=(variant,children)=>h('div',{class:['toolPanel',variant]},children);
    const actionButton=(title,onClick,{class:style,...props}={})=>
      h('button',{...props,type:'button',class:['usa-button','usa-button--unstyled',style],onClick},title);
    function choice(label,value,items,change,props={}){
      return h('label',[label,formControl('select',{'aria-label':label,...props,value,onChange:e=>change(e.target.value)},
        items.map(([id,title])=>h('option',{value:id},title)))]);
    }
    function dialogFrame(title,children,{close,element,cls}={}){
      return h('dialog',{'aria-label':title,class:cls,ref:element,onClose:close,
        onVnodeMounted:element?undefined:v=>v.el.showModal(),onVnodeBeforeUnmount:v=>v.el.close()},children);
    }
    function feedback(text,kind='error',heading){
      if(!text)return null;
      return h('div',{class:['usa-alert','usa-alert--'+kind],role:kind==='error'?'alert':'status'},[
        h('div',{class:'usa-alert__body'},[
          heading?h('h2',{class:'usa-alert__heading'},heading):null,
          h('p',{class:'usa-alert__text'},text)
        ])
      ]);
    }
    function modal(title,close,children){
      return dialogFrame(title,[
        h('div',{class:'modalHeading'},[h('h2',title),button('Close',e=>e.currentTarget.closest('dialog').close(),false,'usa-button--unstyled')]),...children
      ],{close});
    }
    const Disclosure={props:['title','initial','level'],setup(props,{slots}){
      const expanded=ref(props.initial),id='disclosure-'+ ++serial;
      return ()=>h('div',{class:'usa-accordion'},[
        h('h'+props.level,{class:'usa-accordion__heading'},[
          h('button',{type:'button',class:'usa-accordion__button','aria-controls':id,
            'aria-expanded':String(expanded.value),onClick:()=>expanded.value=!expanded.value},props.title)
        ]),
        h('div',{id,class:'usa-accordion__content',hidden:!expanded.value},slots.default())
      ]);
    }};
    const disclosure=(title,children,{level=2,initial=false,key=title,cls=''}={})=>
      h(Disclosure,{title,level,initial,key,class:cls},()=>children);
    const density=full=>detailSelector(h,full.value,value=>full.value=value);
    return {formControl,toolPanel,actionButton,choice,dialogFrame,button,feedback,modal,disclosure,density};
  }
  return {components,decide,sessionTitle};
})();
