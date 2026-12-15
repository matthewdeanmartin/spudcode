'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const task = require('../bench/write-dating');

test('coding benchmark grades the submitted program and preserves its source', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dating-verifier-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.equal(task.verify({ dir }).passed, false);

  // A canned transcript should only pass its matching scenario.
  const source = 'print("0.000\\n2.197\\n4.394\\nBEST 4.394")\n';
  fs.writeFileSync(path.join(dir, 'game.py'), source);
  const result = task.verify({ dir });
  assert.equal(result.source, source);
  assert.equal(result.passed, false);
  assert.equal(result.checks[0].error, undefined);
  assert.equal(result.summary, '1/8 game tests, 1/7 best scores');
  assert.equal(result.checks[4].expected, '-0.693\n-3.584\n-3.332\nBEST -0.693');
  assert.equal(result.checks[6].expected.match(/INVALID/g).length, 4);
  assert.ok(!result.checks[7].expected.includes('BEST'));
});

test('repair requires the same model and starts from its exact creation output', () => {
  const { prepare } = require('../bench/repair-dating');
  const source = fs.readFileSync(path.join(__dirname, '../bench/results/granite-second-date/game.py'), 'utf8');
  const run = { suite: 'dating', model: 'local', runId: 'pilot',
    results: [{ id: task.id, details: { source } }] };
  assert.throws(() => prepare(run, 'other'), /same --model/);
  assert.throws(() => prepare({ ...run, suite: 'dating-play' }, 'local'), /creation run/);
  const repair = prepare(run, 'local');
  assert.equal(repair.seed['game.py'], source);
  assert.match(repair.prompt, /0\/9 game tests/);
  assert.match(repair.prompt, /BEST -1\.386/);
  const reviewed = repair.verify({ dir: path.join(__dirname, '../bench/results/granite-second-date') });
  assert.equal(reviewed.creationRun, 'pilot');
  assert.equal(reviewed.checks.length, 9);
  assert.equal(reviewed.passed, false);
});

test('a clean creation gets a review without fabricated failures', () => {
  const { prepare } = require('../bench/repair-dating');
  const dir = path.join(__dirname, '../bench/results/haiku-second-date');
  const source = fs.readFileSync(path.join(dir, 'game.py'), 'utf8');
  const review = prepare({ suite: 'dating', model: 'haiku', runId: 'clean',
    results: [{ id: task.id, details: { source } }] }, 'haiku');
  assert.match(review.prompt, /All tests passed/);
  assert.equal(review.verify({ dir }).passed, true);
});

test('repeated runtime errors share a single reproducer in a small context', () => {
  const source = 'def main():\n    raise ValueError("oops")\nmain()\n';
  const run = { suite: 'dating', model: 'test',
    results: [{ id: task.id, details: { source } }] };
  const { prompt } = require('../bench/repair-dating').prepare(run, run.model);
  assert.match(prompt, /"line":"2"/);
  assert.match(prompt, /"occurrences":9/);
  assert.equal(prompt.match(/ValueError: oops/g).length, 1);
  assert.ok(!prompt.includes('dating-feedback-'));
});
