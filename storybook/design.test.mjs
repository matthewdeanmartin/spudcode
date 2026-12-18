import test from 'node:test';
import assert from 'node:assert/strict';
import {scanJS,scanStyles,census} from './design.mjs';

test('production sources have a unique inventory and stay within the exception budget',()=>{
  const {lines}=census();
  assert.ok(lines.some(r=>r.component==='projects.ProfilePicker'));
});
test('an unregistered Vue component, named renderer or blocking dialog fails review',()=>{
  for(const code of [
    'const Shark={props:["label"],setup(){return ()=>h("div")}}',
    'const Shark={render:()=>h("div")}',
    'function Shark(){return h("section")}'
  ])assert.throws(()=>scanJS('toy.js',code),/Missing Storybook mapping for toy.Shark/);
  assert.throws(()=>scanJS('toy.js','pages.fin=()=>[]'),/Missing Storybook mapping for toy.pages.fin/);
  assert.throws(()=>scanJS('toy.js','window.confirm("Leave?")'),/shared decision/);
});
test('inline renderers, raw controls and literal styles have reviewable locations',()=>{
  const reports=[];
  scanJS('toy.js','const go=()=>h("button","Go");document.createElement("dialog")',r=>reports.push(r));
  scanStyles('toy.css','.x{color:var(--navy);background:#bbb;font-size:11px}',r=>reports.push(r));
  assert.deepEqual(reports,['raw button toy.js go','inline renderer toy.go','raw dialog toy.js anonymous','toy.css color #bbb','toy.css font-size 11px']);
});
test('merely loading a helper does not earn coverage',()=>{
  const {source}=scanJS('components.js','const button=()=>42;');
  const window={};
  const button=Function('window',source+'return button;')(window);
  assert.equal(window.__spudRendered,undefined);
  assert.equal(button(),42);
  assert.deepEqual([...window.__spudRendered],['components.button']);
});
