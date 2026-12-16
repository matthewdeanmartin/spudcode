'use strict';
// Node can exit successfully even when suite setup throws before any test ran.
// Preserve the first actionable TAP diagnostic rather than just the summary.
function failure(output){
  const match=/^[ \t]*not ok \d+ - (?![^\n]*# (?:TODO|SKIP)\b)(.+)$/mi.exec(output);
  if(!match)return;
  const block=output.slice(match.index).split(/^[ \t]*\.\.\.\s*$/m)[0];
  const field=key=>block.match(new RegExp('^[ \\t]*'+key+': (.+)$','m'))?.[1]?.trim().replace(/^['"]|['"]$/g,'');
  const location=field('location')||match[1].trim();
  const message=field('error');
  const cause=output.match(/^# (?:\w*Error)(?: \[.*?\])?: .+$/m)?.[0];
  const setup=field('type')==='suite'||/^# tests 0$/m.test(output);
  const detail=[location,field('name'),message==='|-'?null:message,cause].filter(Boolean).join(' · ');
  return {setup,text:detail.slice(0,500)};
}
function relative(text){
  return text.replace(/(?:file:\/\/)?\/tmp\/check-[\w-]+(?=\/|$)/gm,'.');
}
module.exports={failure,relative};
