'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sub = require('@productline/kernel/nearest');
const words = require('../lib/words.js');

test('the nearest subpath gives the same distance and nearest as the wording helpers', () => {
  assert.equal(sub.nearest, words.nearest);
  assert.equal(sub.distance, words.distance);
  assert.equal(sub.nearest('slcie', ['note', 'slice', 'slo']), 'slice');
  assert.equal(sub.nearest('p99', ['ops', 'slo']), undefined);
  assert.equal(sub.nearest('ab', ['ac', 'ad']), 'ac', 'a tie goes to the first candidate');
  assert.equal(sub.nearest('sli', ['slice']), 'slice', 'two letters shorter is still within distance 2');
  assert.equal(sub.nearest('s', ['slice']), undefined, 'four letters shorter is not');
  assert.equal(sub.nearest('slcie', ['slice', 'slide']), 'slice', 'a later candidate at the same distance does not replace the first');
});
