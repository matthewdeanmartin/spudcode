'use strict';
// Worker-only compiler. All program reads are against the supplied snapshot or pinned libraries.
function compileTypeScript(files,query){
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
  if(query)return moduleQuery(sources,files,host,options,query);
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

function moduleQuery(sources,files,host,options,{action,path,selection,replacement}){
  const roots=Object.keys(files).filter(n=>/\.(m?js|ts)$/.test(n)).map(n=>'/'+n);
  const service=ts.createLanguageService({...host,
    getCompilationSettings:()=>({...options,allowJs:true,noEmit:true}),
    getScriptFileNames:()=>roots,getScriptVersion:()=>'1',
    getScriptSnapshot:n=>sources.has(n)?ts.ScriptSnapshot.fromString(sources.get(n)):undefined});
  if(action==='graph')return {text:roots.map(n=>n.slice(1)+' imports '+ts.preProcessFile(sources.get(n)).importedFiles.map(x=>x.fileName).join(', ')).join('\n')};
  const file='/'+path,text=sources.get(file);
  if(!roots.includes(file)||!selection||text.indexOf(selection)<0||text.indexOf(selection)!==text.lastIndexOf(selection))throw Error('Select an exact, unique source fragment.');
  const pos=text.indexOf(selection);
  const program=service.getProgram();
  const describe=({fileName,textSpan})=>{
    const where=program.getSourceFile(fileName).getLineAndCharacterOfPosition(textSpan.start);
    return fileName.slice(1)+':'+(where.line+1)+':'+(where.character+1);
  };
  if(action==='references'||action==='definition'){
    const matches=action==='definition'?service.getDefinitionAtPosition(file,pos):service.getReferencesAtPosition(file,pos);
    return {text:matches?.map(describe).join('\n')||'No matches.'};
  }
  const changes=[];
  if(action==='rename'){
    if(!/^[A-Za-z_$][\w$]*$/.test(replacement)||roots.some(n=>sources.get(n).includes(replacement)))throw Error('Choose a fresh JavaScript identifier.');
    const matches=service.findRenameLocations(file,pos,false,false,true);
    if(!matches?.length)throw Error('No binding to rename.');
    for(const m of matches)changes.push({path:m.fileName.slice(1),span:m.textSpan,newText:(m.prefixText||'')+replacement+(m.suffixText||'')});
  }else if(action==='extract'){
    const range={pos,end:pos+selection.length};
    const opts={newLineCharacter:'\n',indentSize:2,convertTabsToSpaces:true};
    const refactor=service.getApplicableRefactors(file,range,{}).find(r=>r.name==='Extract Symbol');
    const op=refactor?.actions.find(a=>a.kind?.startsWith('refactor.extract.function'));
    if(!op)throw Error('Select complete statements or an expression suitable for extraction.');
    const result=service.getEditsForRefactor(file,opts,range,refactor.name,op.name,{});
    for(const e of result?.edits||[])for(const change of e.textChanges)changes.push({path:e.fileName.slice(1),...change});
  }else throw Error('Unknown module action');
  if(!changes.length)throw Error('No safe change available.');
  const updated={};
  for(const {path,span,newText} of changes.sort((a,b)=>b.span.start-a.span.start)){
    if(!roots.includes('/'+path))throw Error('Change outside project.');
    const original=updated[path]??files[path];
    updated[path]=original.slice(0,span.start)+newText+original.slice(span.start+span.length);
  }
  const ops=Object.entries(updated).map(([path,content])=>{
    if(ts.createSourceFile(path,content,ts.ScriptTarget.ESNext).parseDiagnostics.length)throw Error('Proposed edit has a syntax error.');
    return {op:'write',path,content};
  });
  return {ops,text:changes.map(c=>c.path+' @'+c.span.start+' -'+files[c.path].slice(c.span.start,c.span.start+c.span.length)+' +'+c.newText).join('\n')};
}
