// PERFORMANCE-STANDARDS.md: the bench's sizes, timing and near-linear verdict.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scaled, time, nearLinear } from '../scripts/bench.js';
import { parse, check, fixture } from './helpers.js';
import { frontline } from '../src/index.js';

test('scaled(1) has the screens of twitter-ui.dsl, and scaled(n) has n times them with one system block', () => {
  const one = frontline(fixture('twitter-ui.dsl'), { parse, check }).screens.length;
  assert.equal(frontline(scaled(1), { parse, check }).screens.length, one);
  const text = scaled(3);
  assert.equal(frontline(text, { parse, check }).screens.length, 3 * one);
  assert.equal(text.match(/^system /gm).length, 1);
});

test('time gives the median per call over runs of a batch, after one warm-up call', () => {
  let calls = 0;
  assert.ok(time(() => { calls++; }, 5, 3) >= 0);
  assert.equal(calls, 1 + 5 * 3);
});

test('nearLinear passes a ratio at most 1.1 times the model growth and misses above it', () => {
  assert.equal(nearLinear(5.5, 5), 'PASS');
  assert.equal(nearLinear(5.51, 5), 'MISS');
});
