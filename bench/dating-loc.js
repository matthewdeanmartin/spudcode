'use strict';

// Usage: node bench/dating-loc.js <creation.json> [repair.json]
// Reads archived results only. No submitted Python is executed.
const fs = require('node:fs');

function codeLines(source) {
  return source.split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith('#'));
}

// Exact, in-order source lines retained across snapshots. Ignore blank lines
// and comments, but preserve indentation because this is Python.
function retained(before, after) {
  const row = new Uint32Array(after.length + 1);
  for (const line of before) {
    let diagonal = 0;
    for (let j = 1; j <= after.length; j++) {
      const prev = row[j];
      row[j] = line === after[j-1] ? diagonal + 1 : Math.max(row[j-1], prev);
      diagonal = prev;
    }
  }
  return row[after.length];
}

function measure(create, repair) {
  const first = create.results.find(r => r.id === 'write-second-date');
  if (!first) throw new Error('Expected a dating creation run');
  const second = repair?.results.find(r => r.id === 'repair-second-date');
  if (repair && (!second || repair.model !== create.model ||
      (second.details?.creationRun && second.details.creationRun !== create.runId))) {
    throw new Error('Mismatched creation and repair runs');
  }
  const last = second || first;
  const before = codeLines(first.details?.source || '');
  const after = codeLines(last.details?.source || '');
  const kept = retained(before, after);
  const elapsedMs = first.elapsedMs + (second?.elapsedMs || 0);
  const daily = Math.round(after.length * 86400000 / elapsedMs);
  return {
    model: create.model, creation: create.runId, repair: repair?.runId,
    draft: before.length, retained: kept, added: after.length - kept,
    removed: before.length - kept, final: after.length, elapsedMs,
    draftPerDay: Math.round(before.length * 86400000 / first.elapsedMs),
    finalPerDay: daily, passed: last.passed,
    tests: last.details?.checks?.length || 0,
    passedTests: last.details?.checks?.filter(t => t.passed).length || 0,
    timedOut: !!(first.timedOut || second?.timedOut)
  };
}

if (require.main === module) {
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  console.log(JSON.stringify(measure(read(process.argv[2]), process.argv[3] && read(process.argv[3])), null, 2));
}
module.exports = { measure };
