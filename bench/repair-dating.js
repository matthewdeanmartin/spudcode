'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// A single exception can produce nine near-identical tracebacks. Show one
// reproducer per crash and keep the complete transcripts in the run JSON.
function summarizeFailures(failures) {
  const crashes = new Map();
  const examples = [];
  for (const c of failures) {
    const error = c.error?.trim().split(/\r?\n/).at(-1).slice(-160);
    const line = c.error && [...c.error.matchAll(/game\.py", line (\d+)/g)].at(-1)?.[1];
    const key = error && JSON.stringify([line, error]);
    if (key && crashes.has(key)) {
      crashes.get(key).occurrences++;
      continue;
    }
    const example = { input: c.input, expected: c.expected,
      actual: c.actual.slice(0, 250), line, error };
    if (key) {
      example.occurrences = 1;
      crashes.set(key, example);
    }
    examples.push(example);
  }
  return examples.map(example => JSON.stringify(example)).join('\n');
}

function repairPrompt(before) {
  const failures = before.checks.filter(c => !c.passed);
  const feedback = failures.length
    ? summarizeFailures(failures)
    : 'All tests passed. Review for correctness. Leave the file unchanged if no fix is needed.';
  return `Review your existing game.py and fix any failures in place. Read the file first.
${require('./write-dating').specification}
Test report: ${before.summary}
${feedback}`;
}

function prepare(run, model) {
  const checkDating = require('./check-dating');
  if (!model || run.model !== model || run.suite !== 'dating') {
    throw new Error('Use --from-run with a dating creation run for the same --model');
  }
  const source = run.results.find(r => r.id === 'write-second-date')?.details?.source;
  if (!source) throw new Error('Creation run contains no game.py');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dating-feedback-'));
  try {
    fs.writeFileSync(path.join(dir, 'game.py'), source);
    const before = checkDating({ dir, repair: true });
    return {
      id: 'repair-second-date',
      lang: 'python',
      seed: { 'game.py': source },
      prompt: repairPrompt(before),
      verify: context => ({ ...checkDating({ ...context, repair: true }),
        creationRun: run.runId, before: before.summary }),
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { id: 'repair-second-date', prepare, repairPrompt };
