'use strict';
const {parse} = require('smol-toml');

const profiles = {
  python:['py','Python','Flask','pytest','core'],
  javascript:['mjs','Node.js ESM','Hono','node:test','core'],
  sqlite:['sql','SQLite','named queries','rows','core'],
  ruby:['rb','Ruby','Sinatra','Minitest','core'],
  bash:['sh','Bash','commands','Bats','core'],
  powershell:['ps1','PowerShell','module','Pester','automation'],
};

function resolve(text,requested) {
  const m = parse(text);
  for (const k of Object.keys(m))
    if (!['version','profile','entry','checks'].includes(k)) throw new Error('Unknown field '+k);
  if (m.version!==1 || !Object.hasOwn(profiles,m.profile)) throw new Error('Unknown managed profile or version');
  if (requested && requested!==m.profile) throw new Error('Conflicting profile');
  const [ext,language,framework,runner,image]=profiles[m.profile];
  if (typeof m.entry!=='string' || !/^[A-Za-z_][A-Za-z0-9_]{0,63}\.[a-z0-9]+$/.test(m.entry) ||
      !m.entry.endsWith('.'+ext)) throw new Error('Invalid owned filename');
  if (!Array.isArray(m.checks) || !m.checks.length || m.checks.length>12 ||
      m.checks.some(id=>typeof id!=='string' || !/^[a-z][a-z0-9_-]{0,31}$/.test(id)) ||
      new Set(m.checks).size!==m.checks.length) throw new Error('Invalid fixture IDs');
  return {...m,ext,language,framework,runner,image};
}

function brief(profile,version) {
  const imports = profile.profile==='sqlite' ? 'one ordered query, no extensions' : 'stdlib only';
  return profile.language+' '+version+', '+profile.entry+', '+imports+
    ', stdin → stdout. Concise complete code only. No prose or fences.';
}

module.exports={resolve,brief};
