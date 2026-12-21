'use strict';
const fs=require('node:fs'),path=require('node:path');
// Only portable session logic. Never follow arbitrary imports into the host runtime.
const allowed=['spud/graph','spud/web-methods','spud/refactor','spud/feedback','spud/command-advice','spud/investigation','spud/shells','spud/explore','spud/arguments','spud/guidance','spud/batch','spud/projection','spud/threads','spud/session','spud/unguided','spud/workflow','spud/tdd','spud/tap','spud/events','spud/recovery','spud/repair-hints','spud/fork-recovery','spud/public-route','governor/early_stop','spud/revisions','spud/edits',
  'spud/whole-files','spud/expectations','governor/progress','governor/quality_monitor','tools/tool_call_extractor','tools/liquid_tool_parser','managed/feedback'];
module.exports=function bundle(){
  const factories=allowed.map(id=>{
    const code=fs.readFileSync(path.join(__dirname,'../src',id+'.js'),'utf8')
      .replace(/require\(['"]([^'"]+)['"]\)/g,(_,dep)=>{
        const target=dep.startsWith('.')?path.posix.join(path.posix.dirname(id),dep):dep;
        if(!allowed.includes(target)&&!['node:util','node:crypto','acorn','eslint-scope'].includes(target))throw Error('Unsupported browser import '+dep);
        return 'load('+JSON.stringify(target)+')';
      });
    return JSON.stringify(id)+':function(module){\n'+code+'\n}';
  });
  const scope=require('esbuild').buildSync({entryPoints:[require.resolve('eslint-scope')],platform:'browser',bundle:true,format:'cjs',minify:true,write:false});
  factories.push('"eslint-scope":function(module){const exports=module.exports;\n'+scope.outputFiles[0].text+'\n}');
  // Acorn's UMD build uses the local CommonJS exports, never a global.
  factories.push('"acorn":function(module){const exports=module.exports;\n'+
    fs.readFileSync(require.resolve('acorn'),'utf8')+'\n}');
  return '('+bootstrap.toString().replace('FACTORIES',()=>'{'+factories.join(',\n')+'}')+')();';
};
// Insert the module factories inside the closure so load and Buffer stay private.
function bootstrap(){
  const factories=FACTORIES;
  const Buffer={byteLength:s=>new TextEncoder().encode(s).length};
  const cache={
    'node:util':{stripVTControlCharacters:s=>s.replace(/\x1b\[[0-9;]*m/g,'')},
    // Scratch revisions only compare for equality. Use the entire string as the key.
    'node:crypto':{randomUUID:()=>crypto.randomUUID(),createHash:()=>({update:value=>({digest:()=>value})})}
  };
  function load(id){
    if(!Object.hasOwn(cache,id)){
      const module={exports:{}};
      factories[id](module);
      cache[id]=module.exports;
    }
    return cache[id];
  }
  window.SpudHarness={methods:load('spud/web-methods'),refactor:load('spud/refactor'),Threads:load('spud/threads').Threads,diff:load('spud/revisions').diff,applyDiff:load('spud/edits').applyDiff,Session:load('spud/session').Session,render:load('spud/events').render};
}
