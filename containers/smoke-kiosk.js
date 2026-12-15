'use strict';
const assert=require('node:assert/strict');
const {grade}=require('../bench/kiosk');
const {profile,sandbox}=require('../src/spud/profiles');
async function main(){
  const {execute}=await sandbox(profile('javascript'));
  const files={'store.mjs':`export function createStore(s){
    const list=JSON.parse(s.getItem("list")||"[]");
    const save=()=>s.setItem("list",JSON.stringify(list));
    return {posts:()=>list,post(title,body){
      if(!title.trim()||!body.trim())return;
      const p={id:list.length,title,body,comments:[]};list.push(p);save();return p;
    },comment(id,name,text){if(!name.trim()||!text.trim())return;list[id].comments.push({name,text});save()}}
  }`,'store.test.mjs':`import {test} from 'node:test';import assert from 'node:assert/strict';
  import {createStore} from './store.mjs';test('post',()=>{const s=createStore({getItem(){},setItem(){}});
  s.post('a','b');assert.equal(s.posts().length,1)})`};
  const r=await grade(files,execute);
  assert.equal(r.checks.filter(c=>c.passed).length,9);
  assert.equal(r.caughtBroken,true);
  assert.deepEqual(r.missing,['index.html','app.mjs']);
  const broken=await grade({'store.mjs':files['store.mjs'].replace('list[id]','list[1]')},execute);
  assert.equal(broken.checks[4].passed,false);
  assert.equal((await grade({},execute)).checks.length,0);
  console.log('Kiosk fixtures passed: reference, broken routing, test mutation, absent files');
}
main().catch(e=>{console.error(e);process.exitCode=1});
