'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Each scenario starts a new game. Keep both inputs and assertions outside
// the agent's workspace. Expected scores use JS, independent of the submission.
const scenarios = [
  ['linear and zero gifts', [1, 2, 0, 0, 0], ['0 0', '8 0', '0 8']],
  ['squared terms', [0, 0, -0.25, 0.35, 0], ['3 0', '0 4', '2 6']],
  ['complements', [0, 0, 0, 0, 1.7], ['4 4', '8 0', '1 5']],
  ['substitutes', [1.1, 0.9, -0.12, -0.2, -1.5], ['4 4', '2 0', '0 5']],
  ['negative best and stop', [-1, -2, 0, 0, 0], ['1 0', '0 5', '6 1', '0 0']],
  ['budget and signs', [1, 1, 0, 0, 1], ['5 4', '-1 3', '2 -1', '2 6', '1 0', '0 2']],
  ['malformed guesses', [2, 1, 0, 0, 0], ['1 1', '', 'oops', '1 2 3', '2.5 1', '2 0', '0 2']],
  ['early EOF', [0.5, 1, 0, -0.2, 1], ['2 3', '0 1']],
];

function expectedOutput([a, b, c, d, e], guesses) {
  const scores = [];
  const lines = [];
  for (const line of guesses) {
    const parts = line.trim().split(/\s+/).map(Number);
    if (parts.length !== 2 || parts.some(n => !Number.isInteger(n) || n < 0) ||
        parts[0] + parts[1] > 8) {
      lines.push('INVALID');
      continue;
    }
    const [x, y] = parts.map(Math.log1p);
    const value = a*x + b*y + c*x*x + d*y*y + e*x*y;
    lines.push(value.toFixed(3));
    scores.push(value);
    if (scores.length === 3) {
      lines.push('BEST ' + Math.max(...scores).toFixed(3));
      break;
    }
  }
  return lines.join('\n');
}

module.exports = function checkDating({ dir, repair = false }) {
  const file = path.join(dir, 'game.py');
  if (!fs.existsSync(file)) return { passed: false, summary: 'Missing game.py' };
  const source = fs.readFileSync(file, 'utf8');
  const python = process.platform === 'win32' ? 'python' : 'python3';
  return grade(source, repair, input => spawnSync(python, ['-I', '-S', '-B', 'game.py'], {
    cwd: dir, input, encoding: 'utf8', timeout: 3000, maxBuffer: 16384, windowsHide: true,
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
  }));
};

function casesFor(repair) {
  return repair ? [...scenarios,
    ['below minus one', [-1, -2, 0, 0, 0], ['3 0', '0 5', '6 1']],
  ] : scenarios;
}

function grade(source, repair, execute) {
  const cases = casesFor(repair);
  const checks = cases.map(([name, weights, guesses], i) => {
    const input = [weights.join(' '), ...guesses].join('\n') + '\n';
    const expected = expectedOutput(weights, guesses);
    const run = execute(input, i);
    const actual = (run.stdout || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
    const error = (typeof run.error === 'string' ? run.error : run.error?.message) || run.stderr || undefined;
    const passed = run.status === 0 && !error && actual === expected;
    return { name, passed, input, expected, actual, error, exitCode: run.status };
  });
  const count = checks.filter(check => check.passed).length;
  // Separate correct final scores from exact transcript compliance.
  const complete = checks.filter(check => check.expected.includes('BEST '));
  const correctBest = complete.filter(({ actual, expected, exitCode }) =>
    exitCode === 0 && actual.split('\n').at(-1) === expected.split('\n').at(-1)
  ).length;
  const summary = `${count}/${checks.length} game tests, ${correctBest}/${complete.length} best scores`;
  return { passed: count === checks.length, summary, source, checks };
}

module.exports.inputs = () => casesFor(true).map(([, weights, guesses]) =>
  [weights.join(' '), ...guesses].join('\n') + '\n');
module.exports.gradeTranscripts = (source, runs) => {
  if (!Array.isArray(runs) || runs.length !== casesFor(true).length) throw new Error('Missing transcripts');
  return grade(source, true, (_, i) => runs[i]);
};
