'use strict';
// Interactive browser probes only. The recorded comparison uses plain Bash.
// Supply copies of regular files and discard interpreter writes, as for examples.
let pythonRuntime;
async function snippet(name,args,ctx){
  const lines=[];
  const result=(exitCode,stderr='')=>({exitCode,stdout:lines.join('\n')+(lines.length?'\n':''),stderr});
  try{
    const js=name==='node';
    const flag=js?'-e':'-c';
    const [first,second]=args;
    if(first?.startsWith('-')&&first!==flag&&first!=='-')throw Error('Browser supports '+name+' '+flag+', stdin or a script path');
    const resolve=p=>ctx.fs.resolvePath(ctx.cwd,p);
    const stdin=new TextDecoder().decode(Uint8Array.from(ctx.stdin,c=>c.charCodeAt(0)));
    const source=first===flag?second:!first||first==='-'?stdin:await ctx.fs.readFile(resolve(first));
    if(typeof source!=='string')throw Error('Missing snippet');
    const files=new Map();
    for(const dir of new Set(['/tmp/project',ctx.cwd])){
      if(!await ctx.fs.exists(dir))continue;
      for(const entry of await ctx.fs.readdir(dir)){
        const path=ctx.fs.resolvePath(dir,entry);
        if((await ctx.fs.lstat(path)).isFile)files.set(path,await ctx.fs.readFile(path));
      }
    }
    if(js){
      const read=path=>{
        if(path===0)return stdin;
        const data=files.get(resolve(path));
        if(data===undefined)throw Error('No scratch file '+path);
        return data;
      };
      const log=(...args)=>lines.push(args.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '));
      const require=id=>{
        if(['fs','node:fs'].includes(id))return {readFileSync:read,existsSync:p=>files.has(resolve(p))};
        if(['crypto','node:crypto'].includes(id))return {webcrypto:crypto,getRandomValues:crypto.getRandomValues.bind(crypto)};
        if(!id.startsWith('./'))throw Error('No Node package '+id+' in this browser');
        const module={exports:{}};
        new Function('module','exports','require',read(id)+'\n;if(typeof main==="function")module.exports.main=main;')(module,module.exports,require);
        return module.exports;
      };
      new Function('require','console',source)(require,{log,error:log,warn:log});
    }else{
      if(!pythonRuntime){
        importScripts('/pyodide.js');
        pythonRuntime=await loadPyodide({indexURL:location.origin+'/'});
      }
      const py=pythonRuntime;
      const root='/probe-'+crypto.randomUUID();
      py.FS.mkdirTree(root+ctx.cwd);
      for(const [path,data] of files){
        py.FS.mkdirTree(root+path.slice(0,path.lastIndexOf('/')));
        py.FS.writeFile(root+path,data);
      }
      py.FS.chdir(root+ctx.cwd);
      py.setStdout({batched:line=>lines.push(line)});
      py.setStderr({batched:line=>lines.push(line)});
      py.globals.set('_probe_source',source);
      py.globals.set('_probe_input',first&&first!=='-'?stdin:'');
      py.globals.set('_probe_args',JSON.stringify(first===flag?['-c',...args.slice(2)]:args));
      py.runPython([
        'import sys, io, json, importlib',
        'sys.modules.pop("app", None)',
        'importlib.invalidate_caches()',
        'sys.path[0] = "."',
        'sys.argv = json.loads(_probe_args) or ["-"]',
        'sys.stdin = io.StringIO(_probe_input)',
        'exec(_probe_source, {"__name__":"__main__", "__file__":sys.argv[0]})'
      ].join('\n'));
    }
    return result(0);
  }catch(e){return result(1,String(e.message||e).slice(-800)+'\n')}
}
function snippetCommands(){
  return ['node','python','python3'].map(name=>({name,execute:(args,ctx)=>snippet(name,args,ctx)}));
}
