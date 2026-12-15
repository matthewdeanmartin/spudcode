'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { score, task } = require('../bench/dating');

const optimal = { Ari: [4,0,4], Bea: [8,0,0], Cam: [4,4,0], Dev: [0,4,4] };

test('Second Date rewards four different optima, all absent from the history', () => {
  const result = score(optimal);
  assert.equal(result.passed, true);
  for (const round of result.rounds) {
    assert.deepEqual(round.best, optimal[round.name]);
    assert.equal(round.points, 100);
    assert.ok(!task.prompt.includes(round.best.join(',')));
  }
});

test('Second Date gives partial credit in joy levels and penalizes ignoring interactions', () => {
  const { passed, rounds } = score({ ...optimal, Cam: [5,3,0], Dev: [8,0,0] });
  assert.equal(passed, false);
  assert.ok(rounds[2].points > 85 && rounds[2].points < 86);
  assert.ok(rounds[3].points < 2);
});

test('Second Date rejects invalid bundles independently', () => {
  for (const Ari of [undefined, null, [9,0,0], [0,-1,1], [1.5,1,1], ['1',0,0], [4,4], [1,2,3,0]]) {
    const result = score({ ...optimal, Ari });
    assert.equal(result.passed, false);
    assert.deepEqual(result.rounds.map(r => r.points), [0,100,100,100]);
  }
});
