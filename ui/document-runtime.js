'use strict';
const Markdown=require('markdown-it');
const Ajv=require('ajv');
function markdown(text,requirements){
  const md=new Markdown({html:false,linkify:false});
  const tokens=md.parse(text,{}),issues=[],headings=[],links=[],anchors=new Set();
  let level=0;
  for(const [i,t] of tokens.entries()){
    if(t.type==='heading_open'){
      const n=Number(t.tag[1]),name=tokens[i+1].content;
      if(n>level+1)issues.push('Skipped heading level at '+name);
      level=n;headings.push(name);
      const slug=name.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu,'').replace(/\s+/g,'-');
      if(anchors.has(slug))issues.push('Duplicate heading '+name);
      anchors.add(slug);
    }
    for(const child of t.children||[])if(child.type==='link_open')links.push(child.attrGet('href'));
  }
  if(!headings.length)issues.push('Add a heading.');
  for(const href of links)if(href.startsWith('#')&&!anchors.has(href.slice(1)))issues.push('Missing anchor '+href);
  for(const name of requirements.headings||[])if(!headings.includes(name))issues.push('Missing heading '+name);
  for(const link of requirements.links||[])if(!links.includes(link))issues.push('Missing link '+link);
  for(const phrase of requirements.contains||[])if(!text.includes(phrase))issues.push('Missing text '+phrase);
  return issues;
}
function run(target,source,inputs){
  if(target==='markdown')return inputs.map(input=>markdown(source,input));
  const validate=new Ajv({strict:true,ownProperties:true}).compile(JSON.parse(source));
  return inputs.map(input=>validate(input));
}
module.exports={run,markdown};
