'use strict';
// This script is served only on the asset-only runner origin.
let bash,cwd='/tmp/project',synced={};
async function shell({files,command,snippets}){
  if(!bash){
    importScripts('/bash.js');
    const {Bash}=SpudShell;
    if(snippets)importScripts('/snippets.js');
    bash=new Bash({cwd,files:{'/tmp/project/.start':''},customCommands:snippets?snippetCommands():[]});
  }
  for(const name of Object.keys(synced))if(!Object.hasOwn(files,name)){
    await bash.fs.rm('/tmp/project/'+name,{force:true});
  }
  for(const [name,text] of Object.entries(files)){
    if(synced[name]!==text){
      await bash.fs.mkdir('/tmp/project/'+name.split('/').slice(0,-1).join('/'),{recursive:true});
      await bash.fs.writeFile('/tmp/project/'+name,text);
    }
  }
  synced=files;
  const r=await bash.exec(command,{cwd});
  cwd=r.env.PWD||cwd;
  return {exit:r.exitCode,text:'Scratch only · cwd '+cwd+'\n'+(r.stdout+r.stderr).slice(-2500)};
}
async function evaluate({target,source,inputs,files,entry,argv,stdin}){
  if(target==='web'){
    const main=new Function('"use strict";\n'+source+'\nreturn main;')();
    return inputs.map(x=>main(x));
  }
  if(target==='wasm'){
    importScripts('/wabt.js');
    const wabt=await WabtModule();
    const mod=wabt.parseWat('app.wat',source);
    try{
      mod.validate();
      const compiled=await WebAssembly.compile(mod.toBinary({}).buffer);
      if(WebAssembly.Module.imports(compiled).length)throw Error('app.wat must be self-contained. Remove imports.');
      if(!WebAssembly.Module.exports(compiled).some(e=>e.name==='main'&&e.kind==='function'))
        throw Error('app.wat must export a function named "main".');
      const instance=await WebAssembly.instantiate(compiled,{});
      // A typed import checks the actual Wasm signature before JS can coerce values.
      const contract=new Uint8Array([0,97,115,109,1,0,0,0,1,8,1,96,3,127,127,127,1,127,
        2,9,1,0,4,109,97,105,110,0,0]);
      try{await WebAssembly.instantiate(contract,{'':instance.exports})}
      catch{throw Error('app.wat main needs (param i32 i32 i32) (result i32).')}
      return inputs.map((x,i)=>{
        try{return instance.exports.main(...x)}
        catch(e){throw Error('app.wat main trapped on input '+(i+1)+': '+e.message)}
      });
    }finally{mod.destroy()}
  }
  if(target!=='python'&&target!=='python-cli')throw Error('Unknown runtime');
  importScripts('/pyodide.js');
  const py=await loadPyodide({indexURL:location.origin+'/'});
  if(target==='python-cli'){
    const root='/tmp/project';
    py.FS.mkdirTree(root);
    for(const [name,text] of Object.entries(files)){
      if(!/^(?:[\w.-]+\/)?[\w.-]+$/.test(name)||name.split('/').includes('..'))throw Error('Invalid path');
      if(name.includes('/'))py.FS.mkdirTree(root+'/'+name.split('/')[0]);
      py.FS.writeFile(root+'/'+name,text);
    }
    py.FS.chdir(root);
    py.globals.set('_job',JSON.stringify({entry,argv,stdin}));
    return py.runPython(`
import json, sys, io, runpy, contextlib
j = json.loads(_job)
sys.argv = [j['entry']] + j['argv']
sys.stdin = io.StringIO(j['stdin'])
sys.path.insert(0, '/tmp/project')
out = io.StringIO()
with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
    try:
        runpy.run_path(j['entry'], run_name='__main__')
    except SystemExit as e:
        if e.code:
            print('Exit', e.code)
out.getvalue()
`);
  }
  py.globals.set('_inputs',JSON.stringify(inputs));
  py.globals.set('_source',source);
  return JSON.parse(py.runPython(`
import ast, inspect, json, traceback
def evaluate_app(source, inputs):
    scope = {"__name__": "__main__"}
    tree = ast.parse(source, filename="app.py")
    try:
        exec(compile(tree, "app.py", "exec"), scope)
        main = scope.get("main")
        if not callable(main):
            raise TypeError("app.py must define main(data)")
        try:
            inspect.signature(main).bind(None)
        except TypeError:
            raise TypeError("main must accept one positional input") from None
        results = []
        for i, data in enumerate(inputs, 1):
            value = main(data)
            try:
                json.dumps(value, allow_nan=False)
            except (TypeError, ValueError) as exc:
                raise TypeError(f"main result {i} is not JSON compatible: {exc}") from None
            results.append(value)
        return json.dumps(results, allow_nan=False)
    except Exception as exc:
        frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == "app.py"]
        if frames:
            line = frames[-1].lineno
            raise RuntimeError(f"app.py:{line} {type(exc).__name__}: {exc}") from None
        raise
evaluate_app(_source, json.loads(_inputs))
`));
}
onmessage=async({data})=>{
  const start=performance.now();
  try{
    const result=await (data.command!==undefined?shell(data):evaluate(data));
    const assets=performance.getEntriesByType('resource');
    postMessage({result,metrics:{ms:Math.round(performance.now()-start),
      transfer:assets.reduce((n,a)=>n+a.transferSize,0),decoded:assets.reduce((n,a)=>n+a.decodedBodySize,0)}});
    performance.clearResourceTimings();
  }catch(e){postMessage({error:String(e.message||e).slice(-900)})}
};
