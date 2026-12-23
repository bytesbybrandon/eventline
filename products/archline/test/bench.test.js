// Issue #252: the bench reports the 50x/10x ratio as a median with its interquartile range over rounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spread, time, ratio, draftSize, nearLinear } from '../scripts/bench.js';

const spin = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };

test('spread gives the median and quartiles of the values', () => {
  assert.deepEqual(spread([5, 1, 3]), { median: 3, q1: 1, q3: 5 });
  assert.deepEqual(spread([4, 1, 3, 2]), { median: 2.5, q1: 1, q3: 4 });
  assert.deepEqual(spread([5, 4, 3, 2, 1]), { median: 3, q1: 2, q3: 4 });
});

test('time gives the median milliseconds of one call, over runs of a batch of calls', () => {
  let calls = 0;
  assert.ok(time(() => { calls++; spin(0.01); }, 5, 3) > 0);
  assert.equal(calls, 1 + 5 * 3);
});

test('ratio times 10x in batches of 5 and 50x alone, once per round, and spreads the per-round ratios', () => {
  let ten = 0, fifty = 0;
  const s = ratio(() => { ten++; spin(0.01); }, () => { fifty++; spin(0.05); }, 3, 4);
  assert.deepEqual([ten, fifty], [3 * (1 + 4 * 5), 3 * (1 + 4)]);
  assert.ok(s.q1 > 0 && s.q1 <= s.median && s.median <= s.q3 && Number.isFinite(s.q3));
});

// Issue #225: the near-linear target is 1.1 times the model's own growth, with the model counted as the draft's size.
test('draftSize counts the draft commands, policy workers and automations, read models and events', () => {
  const d = { commands: [1, 2, 3], nodes: [{ role: 'worker' }, { role: 'automation' }, { role: 'actor' }], readModels: [5, 6], storeRefs: [7, 8, 9], services: [0] };
  assert.equal(draftSize(d), 10);
});

test('nearLinear passes a median ratio at most 1.1 times the model growth and misses above it', () => {
  assert.equal(nearLinear(5.5, 5), 'PASS');
  assert.equal(nearLinear(3, 5), 'PASS');
  assert.equal(nearLinear(5.51, 5), 'MISS');
});
