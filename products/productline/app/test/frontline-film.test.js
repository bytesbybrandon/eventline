// Spec 076 FR-013 and FR-014: the film's fold and how far each way of scrolling pulls it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REST, clamp, easeInOut, fold, heroGoal, passed, sheetPull, towards } from '../src/lib/frontline-film.ts';

test('a stuck sheet keeps its four corners, a gone one keeps none, and one half off is cut in two', () => {
  const stuck = fold(0, 200, 100, 0.6);
  assert.equal(stuck['--kept'], 'polygon(0.0px 0.0px,200.0px 0.0px,200.0px 100.0px,0.0px 100.0px)');
  assert.equal(stuck['--loose'], 'polygon(0 0)');
  assert.equal(fold(1, 200, 100, 0.6)['--kept'], 'polygon(0 0)');
  const half = fold(0.5, 200, 100, 0.6);
  assert.notEqual(half['--kept'], 'polygon(0 0)');
  assert.notEqual(half['--loose'], 'polygon(0 0)');
  assert.equal(half['--k'], '0.5000');
});

const at = (far) => ({ top: -far * 1000, height: 2000, window: 1000 });
test('the first sheet follows the scroll where the stage stays put, and comes off once elsewhere', () => {
  assert.equal(heroGoal('tall', at(0), false, 0), REST);
  assert.equal(heroGoal('tall', at(0.3), false, 0), 0.5);
  assert.equal(heroGoal('tall', at(0.9), false, 0), 1);
  assert.equal(heroGoal('small', at(0.9), false, 0.06), REST + 0.06);
  assert.equal(heroGoal('still', at(0.9), true, 0), 1);
});

test('the wall comes off one sheet after another, and never by scrolling with reduced motion', () => {
  assert.equal(sheetPull('still', 0, at(1), -500), 0);
  assert.ok(sheetPull('tall', 0, at(0.2), 0) > sheetPull('tall', 1, at(0.2), 0));
  assert.equal(sheetPull('tall', 3, at(1), 0), 1);
  assert.equal(sheetPull('small', 0, at(0), 900), 0);
  assert.equal(sheetPull('small', 0, at(0), 0), 1);
});

test('the example answers only once the question is behind the visitor', () => {
  assert.deepEqual([passed('tall', at(0.8), 0), passed('tall', at(0.9), 0), passed('small', at(0), 300), passed('small', at(0), 200), passed('still', at(1), 0)], [false, true, false, true, false]);
});

test('a frame moves part of the way, lands when close, and lands at once with reduced motion', () => {
  const next = towards(0, 1, 11, 16, false);
  assert.ok(next > 0 && next < 1);
  assert.equal(towards(0.9995, 1, 11, 16, false), 1);
  assert.equal(towards(0, 1, 11, 16, true), 1);
  assert.deepEqual([clamp(-1), clamp(2), easeInOut(0), easeInOut(1)], [0, 1, 0, 1]);
});
