'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const refactor=require('../src/spud/refactor');
const {create,toolbox}=require('../ui/applets');
test('rename respects shadowing, property keys, literals, comments and exports',()=>{
  const input="const price=2; // price\nfunction f(price){return price}\nconst a={price}; a.price; 'price'; export {price};";
  assert.throws(()=>refactor(input,'price','cost'),/Ambiguous/);
  const r=refactor(input,'price','cost',1);
  assert.equal(r.content,"const cost=2; // price\nfunction f(price){return price}\nconst a={price: cost}; a.price; 'price'; export {cost as price};");
  assert.equal(r.locations.length,3);
  assert.equal(refactor("import {x} from './lib.js'; console.log(x)",'x','value').content,
    "import {x as value} from './lib.js'; console.log(value)");
  assert.equal(refactor('const {x=1}=obj; x++;','x','y').content,'const {x: y=1}=obj; y++;');
});
test('class references share one declaration and exported functions can rename locals',()=>{
  assert.equal(refactor('class A { f(){return new A()} } new A();','A','B').content,
    'class B { f(){return new B()} } new B();');
  assert.equal(refactor('export function f(x){return x}','x','y').content,'export function f(y){return y}');
  assert.throws(()=>refactor('export function f(){}','f','g'),/Direct export/);
});
test('rename fails closed for dynamic scope, exports, collisions and invalid input',()=>{
  for(const [source,next] of [['let x;let y','y'],['let x;f(x)','f'],['let x;eval("x")','z'],
    ['export const x=1','other'],['let x','a.b'],['let x','for'],['function (','valid']])
    assert.throws(()=>refactor(source,'x',next));
});
test('modular tools find references, preserve saved content after failure and report changes',async()=>{
  const tools=toolbox(create('modular','site'));
  const args={path:'app.js',name:'result'};
  assert.match((await tools.execute('find_references',args)).text,/2:7/);
  const before=tools.project.snapshot();
  await assert.rejects(tools.execute('rename_symbol',{...args,replacement:'next'}),/already/);
  assert.deepEqual(tools.project.snapshot(),before);
  assert.ok((await tools.execute('rename_symbol',{...args,replacement:'output'})).changed);
  assert.match(tools.project.read('app.js'),/const output/);
});
