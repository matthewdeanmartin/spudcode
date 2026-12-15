'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { measure } = require('../bench/dating-loc');

function run(source, repair = false) {
  return { model: 'a', runId: repair ? 'b' : 'a', results: [{
    id: repair ? 'repair-second-date' : 'write-second-date', elapsedMs: 60000,
    details: { source, creationRun: repair ? 'a' : undefined, checks: [{passed: true}] }
  }] };
}

test('LOC counts exact retained lines once, including repeated statements', () => {
  const create = run('# test\r\na\r\nb\r\nb\r\n   # comment\r\n');
  const repair = run('a\nb\n  b\nc\n', true);
  const m = measure(create, repair);
  assert.deepEqual([m.draft, m.retained, m.added, m.removed, m.final], [3, 2, 2, 1, 4]);
  assert.equal(m.draftPerDay, 4320);
  assert.equal(m.finalPerDay, 2880);
  assert.equal(measure(create).finalPerDay, 4320);
  assert.throws(() => measure(create, {...repair, model:'b'}));
});

test('missing output contributes zero throughput', () => {
  assert.equal(measure(run(undefined)).draftPerDay, 0);
});
