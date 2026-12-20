'use strict';
// Resolve a single lexical binding. Never run user code or load project configuration.
const acorn=require('acorn'),scope=require('eslint-scope');
function refactor(source,name,replacement,line,modular=true){
  const options={ecmaVersion:2024,sourceType:modular?'module':'script',ranges:true,locations:true};
  const tree=acorn.parse(source,options);
  const manager=scope.analyze(tree,{...options,optimistic:true});
  const variables=manager.scopes.flatMap(s=>s.variables);
  const matches=variables.filter(v=>v.name===name&&v.identifiers.some(n=>!line||n.loc.start.line===line));
  if(!matches.length)throw Error('No local declaration for '+name+'.');
  // Class declarations bind the same identifier inside and outside the class.
  if(matches.length!==1&&!matches.every(v=>v.identifiers[0]===matches[0].identifiers[0]))throw Error('Ambiguous name. Specify a declaration line. Choices: '+matches.flatMap(v=>v.identifiers.map(n=>n.loc.start.line)).join(', '));
  const bindings=matches.flatMap(v=>[...v.identifiers,...v.references.map(r=>r.identifier)]);
  const nodes=[...new Map(bindings.map(n=>[n.start,n])).values()].sort((a,b)=>a.start-b.start);
  const locations=nodes.map(n=>n.loc.start.line+':'+(n.loc.start.column+1));
  if(replacement===undefined)return {locations};
  if(!/^[A-Za-z_$][\w$]*$/.test(replacement)||['arguments','eval','undefined'].includes(replacement))throw Error('Enter a new JavaScript identifier.');
  acorn.parse('let '+replacement+';',options);
  if(variables.some(v=>v.name===replacement)||manager.globalScope.through.some(r=>r.identifier.name===replacement))throw Error('Name already in use. Choose a fresh identifier.');
  const edits=new Map(nodes.map(n=>[n.start,replacement]));
  function visit(n){
    if(!n?.type)return;
    if(n.type==='WithStatement'||n.type==='CallExpression'&&n.callee.name==='eval')throw Error('Dynamic scope prevents static renaming.');
    if(n.type==='ExportNamedDeclaration'&&n.declaration&&manager.getDeclaredVariables(n.declaration).some(v=>v.scope.type==='module'&&matches.includes(v)))
      throw Error('Direct export. Split the export into a separate statement first.');
    if(n.type==='Property'&&n.shorthand&&edits.has(n.key.start))edits.set(n.key.start,name+': '+replacement);
    if(n.type==='ImportSpecifier'&&n.imported.start===n.local.start&&edits.has(n.local.start))edits.set(n.local.start,name+' as '+replacement);
    if(n.type==='ExportSpecifier'&&n.exported.start===n.local.start&&edits.has(n.local.start))edits.set(n.local.start,replacement+' as '+name);
    for(const child of Object.values(n)){
      if(Array.isArray(child))child.forEach(visit);
      else if(child?.type)visit(child);
    }
  }
  visit(tree);
  let content=source;
  for(const node of nodes.reverse())content=content.slice(0,node.start)+edits.get(node.start)+content.slice(node.end);
  acorn.parse(content,options);
  return {locations,content};
}
module.exports=refactor;
