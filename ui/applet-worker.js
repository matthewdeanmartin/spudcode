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
async function evaluate({target,source,inputs,files,entry,argv,stdin,moduleQuery}){
  if(moduleQuery){importScripts('/ts-compiler.js');return compileTypeScript(files,moduleQuery)}
  if(target==='markdown'||target==='schema'){
    importScripts('/documents.js');
    return SpudDocuments.run(target,source,inputs);
  }
  if(target==='lua'){
    importScripts('/lua.js');
    return inputs.map(data=>SpudLua.run(source,data));
  }
  if(target==='sql'){
    importScripts('/sql.js');
    const SQL=await initSqlJs();
    return inputs.map(input=>{
      if(typeof input?.schema!=='string'||typeof input.seed!=='string')throw Error('Use schema and seed SQL strings as input.');
      const db=new SQL.Database();
      try{
        db.run('PRAGMA foreign_keys=ON;');
        db.run(input.schema);db.run(input.seed);
        const result=db.exec(source);
        if(!result.length)return [];
        const {columns,values}=result.at(-1);
        if(new Set(columns).size!==columns.length)throw Error('Use distinct column aliases.');
        if(values.length*columns.length>200000)throw Error('Over 200,000 cells in result.');
        const rows=values.map(row=>Object.fromEntries(columns.map((key,i)=>[key,row[i]])));
        return rows;
      }finally{db.close()}
    });
  }
  if(target==='compile'||target==='typescript'){
    importScripts('/ts-compiler.js');
    const js=compileTypeScript(target==='compile'?files:{'app.ts':source});
    if(target==='compile')return js;
    source=js['app.js'];target='web';
  }
  if(target==='web'){
    const main=new Function('"use strict";\n'+source+'\nreturn main;')();
    return inputs.map(x=>main(x));
  }
  if(target==='wasm')throw Error('WAT projects are archived. View the source instead.');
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
