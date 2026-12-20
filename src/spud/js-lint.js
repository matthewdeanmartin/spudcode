'use strict';
// No project config, plugins, inline directives, autofix or execution.
const {Linter}=require('eslint');
const globals=require('globals');
const linter=new Linter();
const rules=Object.fromEntries(['no-undef','no-const-assign','no-func-assign','no-unreachable','no-dupe-keys'].map(id=>[id,'error']));
function lint(source,modular=false){
  const limit=modular?128:64;
  if(typeof source!=='string'||Buffer.byteLength(source)>limit*1024)throw Error('Expected app.js up to '+limit+' KiB');
  const messages=linter.verify(source,{
    languageOptions:{ecmaVersion:'latest',sourceType:modular?'module':'script',globals:globals.browser},
    rules
  },{filename:'app.js',allowInlineConfig:false});
  const lines=source.split(/\r\n?|\n|\u2028|\u2029/);
  return messages.filter(m=>m.fatal||Object.hasOwn(rules,m.ruleId)).slice(0,3).map(m=>{
    const from=Math.max(0,m.column-65);
    return 'app.js:'+m.line+':'+m.column+' ['+(m.ruleId||'syntax')+'] '+m.message.slice(0,140)+'\n'+
      lines[m.line-1].slice(from,from+150)+'\n'+' '.repeat(m.column-1-from)+'^';
  }).join('\n');
}
module.exports={lint};
