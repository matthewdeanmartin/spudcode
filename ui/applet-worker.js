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
  for(const [name,text] of Object.entries(files)){
    if(synced[name]!==text){
      await bash.fs.mkdir('/tmp/project',{recursive:true});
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
      const {instance}=await WebAssembly.instantiate(mod.toBinary({}).buffer,{});
      return inputs.map(x=>instance.exports.main(...x));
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
  py.runPython(source);
  return JSON.parse(py.runPython('import json\njson.dumps([main(x) for x in json.loads(_inputs)],allow_nan=False)'));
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
