'use strict';
// Worker-only compiler. All program reads are against the supplied snapshot or pinned libraries.
function compileTypeScript(files){
  importScripts('/typescript.js','/type-libs.js');
  const sources=new Map(Object.entries(files).map(([k,v])=>['/'+k,v]));
  const roots=[...sources.keys()].filter(n=>n.endsWith('.ts'));
  for(const [k,v] of Object.entries(self.typeLibs))sources.set('/lib/'+k,v);
  const out={};
  const options={strict:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,
    moduleResolution:ts.ModuleResolutionKind.Bundler,skipLibCheck:true,noEmitOnError:true};
  const host={
    fileExists:n=>sources.has(n),readFile:n=>sources.get(n),
    getSourceFile:(n,language)=>sources.has(n)?ts.createSourceFile(n,sources.get(n),language):undefined,
    getDefaultLibFileName:()=>'/lib/lib.es2022.full.d.ts',getCurrentDirectory:()=>'/',
    getCanonicalFileName:n=>n,useCaseSensitiveFileNames:()=>true,getNewLine:()=>'\n',
    writeFile:(name,text)=>{
      const key=name.replace(/^\//,'');
      if(Object.hasOwn(files,key))throw Error('Duplicate output '+key);
      out[key]=text;
    }
  };
  const program=ts.createProgram(roots,options,host);
  const errors=ts.getPreEmitDiagnostics(program);
  if(errors.length)throw Error(errors.slice(0,4).map(e=>{
    const p=e.file?.getLineAndCharacterOfPosition(e.start||0);
    const loc=p?e.file.fileName.slice(1)+':'+(p.line+1)+':'+(p.character+1):'TypeScript';
    return loc+' TS'+e.code+' '+ts.flattenDiagnosticMessageText(e.messageText,' ');
  }).join('\n'));
  program.emit();
  return out;
}
