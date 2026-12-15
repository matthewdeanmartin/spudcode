'use strict';
const {gradeExamples} = require('../src/governor/single_file');

function pythonTask({filename,specification,examples}) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*\.py$/.test(filename) ||
      typeof specification!=='string' || !specification.trim()) throw new Error('Invalid Python contract');
  validateCases(examples);
  return {
    filename,language:'Python 3 (standard library only)',tags:['python','py','python3'],
    specification,examples,
    // Reject simple conversational answers. Leave ambiguous code to the compiler.
    looksLikeProse:source=>/^[A-Za-z]+(?:[ ,.'’!-]+[A-Za-z]+){2,}[.!]?\s*$/.test(source.trim())
      && !/^(from|import|raise|assert|del|global|nonlocal)\s/.test(source.trim()),
  };
}

function validateCases(cases) {
  if (!Array.isArray(cases) || !cases.length || cases.length>12 ||
      cases.some(c=>typeof c?.input!=='string' || typeof c.expected!=='string' ||
        c.input.length>4096 || c.expected.length>4096))
    throw new Error('Provide 1–12 small stdin and expected stdout pairs');
}

// JSON supplies data only. Never load benchmark-supplied JS or shell commands.
function fromJSON({filename,specification,examples,hidden,symbol},profile) {
  if (profile && profile.entry!==filename) throw new Error('Manifest entry mismatch');
  if (examples?.[0]?.unit!==undefined) {
    if (!profile || profile.profile==='sqlite' || typeof specification!=='string'|| !specification.trim() ||
        !Array.isArray(hidden) || !hidden.length || hidden.length>12 || !Array.isArray(examples) ||
        examples.length!==profile.checks.length) throw new Error('Invalid module contract');
    const all=[...examples,...hidden];
    if (all.some(e=>typeof e.unit!=='string'||!e.unit.trim()||e.unit.length>8192) ||
        new Set(all.map(e=>e.unit)).size!==all.length) throw new Error('Invalid or duplicate unit tests');
    const task={filename,specification,examples,symbol,language:profile.language,tags:[profile.ext,profile.profile]};
    async function grade(source,execute) {
      const runs=[];
      for (const fixture of hidden) runs.push(await execute({source,filename,unit:fixture.unit}));
      const score=runs.filter(r=>r.status===0 && !r.error && !r.stderr).length;
      return {score,total:hidden.length,runs};
    }
    return {task,grade};
  }
  const task = !profile || profile.profile==='python' ? pythonTask({filename,specification,examples})
    : {filename,specification,examples,language:profile.language,tags:[profile.ext,profile.profile]};
  validateCases(examples);
  if (typeof specification!=='string'||!specification.trim()) throw new Error('Missing task description');
  validateCases(hidden);
  const all = [...examples,...hidden];
  if (new Set(all.map(c=>c.input)).size!==all.length) throw new Error('Duplicate inputs');
  async function grade(source,execute) {
    const runs = await execute({source,filename,inputs:hidden.map(c=>c.input)});
    const {passed} = gradeExamples(hidden,runs);
    return {score:passed.length,total:hidden.length,passed,runs};
  }
  return {task,grade};
}

module.exports = {pythonTask,fromJSON};
