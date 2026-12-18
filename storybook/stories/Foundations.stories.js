import exceptions from '../exceptions.json';
import {inventory} from '../inventory.js';
import {button,example} from './render.js';
const {h}=Vue;
const {formControl}=window.SpudUI.components(Vue);
export default {title:'Foundations/Design system'};
export const Inventory={
  render:example('Component inventory','Search for a source file, production component or story. The design check verifies these mappings against executed code.',()=>{
    const query=Vue.ref(''),links=Vue.ref({});
    Vue.onMounted(async()=>{
      const index=await (await fetch('./index.json')).json();
      links.value=Object.fromEntries(Object.values(index.entries).filter(s=>s.type==='story')
        .map(s=>[s.id.split('--').at(-1),'./?path=/story/'+s.id]));
    });
    return ()=>{
      const rows=inventory.filter(item=>Object.values(item).join(' ').toLowerCase().includes(query.value.toLowerCase()));
      return [h('label',['Find a component',formControl('input',{type:'search',onInput:e=>query.value=e.target.value})]),
        h('p',{role:'status'},rows.length+' of '+inventory.length+' mappings'),
        h('div',{class:'dataScroll',role:'region','aria-label':'Registered components',tabindex:0},[
          h('table',[h('thead',h('tr',['Source and component','Story','Foundation'].map(t=>h('th',{scope:'col'},t)))),
            h('tbody',rows.map(r=>h('tr',[h('th',{scope:'row'},r.component),h('td',h('a',{href:links.value[r.story],target:'_top'},r.story)),h('td',r.foundation)])))])
        ])];
    };
  },'button','storybook/inventory.js')
};
export const Tokens={
  render:example('Color and type','These samples resolve the production CSS variables in ui/tokens.css.',()=>()=>[
    h('p',{style:'font-family:var(--font-heading)'},'Merriweather · Section headings'),
    h('p','Source Sans Pro · Interface text'),
    h('pre','Code and tool output'),
    ...['primary','navy','accent','focus','muted','border','panel','info','danger','attention'].map(name=>
      h('p',[h('span',{style:'display:inline-block;width:4rem;height:1rem;margin-right:1rem;background:var(--'+name+')'}),'--'+name])),
    button('Primary',()=>{}),button('Secondary',()=>{},false,'usa-button--outline')
  ],'button','color: var(--primary)')
};

export const Exceptions={
  render:example('Control and style exceptions','Review direct markup and local style values. The counts are checked ceilings. Shared primitives and standalone HTML controls are included.',()=>{
    const query=Vue.ref('');
    return ()=>{
      const rows=Object.entries(exceptions).filter(([key])=>key.toLowerCase().includes(query.value.toLowerCase()));
      return [h('label',['Find a file, element or style value',formControl('input',{type:'search',onInput:e=>query.value=e.target.value})]),
        h('p',{role:'status'},rows.length+' entries'),
        h('div',{class:'dataScroll',role:'region','aria-label':'Reviewed exceptions',tabindex:0},[
          h('table',[h('thead',h('tr',[h('th',{scope:'col'},'Source and pattern'),h('th',{scope:'col'},'Limit')])),
            h('tbody',rows.map(([key,n])=>h('tr',[h('th',{scope:'row'},key),h('td',String(n))])))])
        ])];
    };
  },'table','storybook/exceptions.json')
};
