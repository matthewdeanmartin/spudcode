'use strict';
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function git(cwd, ...args) {
  return execFileSync('git', ['--literal-pathspecs', ...args], {
    cwd, encoding:'utf8', timeout:10000, stdio:['ignore','pipe','pipe'],
  });
}

function cleanStart(cwd) {
  try { return git(cwd,'status','--porcelain') === ''; }
  catch { return false; }
}

// Only publish known writes on a clean baseline, following a full test run.
// Refuse untracked paths that are ignored, pre-staged edits and shell changes.
function publish(cwd, snapshot, message) {
  if (!snapshot.active?.files.size || git(cwd,'diff','--cached','--name-only')) return false;
  const files = [];
  for (const [file, edit] of snapshot.active.files) {
    if (edit.after === undefined || !fs.lstatSync(file).isFile() ||
        !fs.readFileSync(file).equals(Buffer.from(edit.after))) return false;
    files.push(path.relative(cwd,file));
  }
  const changed = git(cwd,'status','--porcelain','-z','--untracked-files=all')
    .split('\0').filter(Boolean);
  if (!changed.length || changed.some(entry=> ![' M','??'].includes(entry.slice(0,2)) ||
    !files.includes(path.normalize(entry.slice(3))))) return false;
  git(cwd,'add','--',...files);
  git(cwd,'commit','--only','-m',message,'--',...files);
  return true;
}
module.exports = {cleanStart,publish};
