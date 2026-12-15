'use strict';

const fs = require('node:fs');
const {getSnapshotManager} = require('../session/snapshot');

// Replacement strings may contain JS substitution tokens. Treat both sides as data.
function replaceOnce(text, needle, replacement) {
  if (typeof needle !== 'string' || !needle || typeof replacement !== 'string')
    return {error: 'Expected nonempty old_str and a string new_str'};
  const start = text.indexOf(needle);
  if (start < 0) return {error: 'old_str not found. Read the current file before retrying.'};
  if (text.indexOf(needle, start + 1) >= 0)
    return {error: 'old_str matches multiple locations. Include more context.'};
  return {content: text.slice(0,start) + replacement + text.slice(start + needle.length),
    line: text.slice(0,start).split('\n').length};
}

function saveEdit(cwd, file, before, after) {
  if (before === after) return {action:'Unchanged', error:'No change. The requested content already exists.'};
  try {
    const snapshot = getSnapshotManager({workdir:cwd});
    const conflict = snapshot.write(file,before,after);
    return conflict ? {error:conflict} : null;
  } catch (error) {
    return {error:error.message};
  }
}

function patchFile(cwd, file, args) {
  const before = fs.readFileSync(file,'utf8');
  const edit = replaceOnce(before,args.old_str,args.new_str);
  if (edit.error) return edit;
  return saveEdit(cwd,file,before,edit.content) || edit;
}

module.exports = {replaceOnce, saveEdit, patchFile};
