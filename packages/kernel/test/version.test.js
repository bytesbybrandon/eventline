'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseVersion, parseRange, satisfies } = require('../lib/version');

test('versions are major.minor.patch with an optional pre-release', () => {
  assert.deepEqual(parseVersion('1.23.0-rc.0'), { nums: [1, 23, 0], pre: ['rc', '0'] });
  for (const bad of ['1.2', 'v1.2.3', '1.2.3.4', '', null]) assert.equal(parseVersion(bad), null, String(bad));
});

test('ranges the kernel cannot read', () => {
  for (const bad of ['>=1', '1.x', '1 || 2', '1.2', '^', '^1.2-rc', '*']) assert.equal(parseRange(bad), null, bad);
});

const cases = [
  ['1.2.3', '1.2.3', true], ['1.2.4', '1.2.3', false],
  ['1.99.0', '^1', true], ['2.0.0', '^1', false], ['0.9.0', '^1', false],
  ['1.23.0', '^1.23', true], ['1.22.9', '^1.23', false], ['1.30.1', '^1.23.0', true],
  ['0.2.5', '^0.2', true], ['0.3.0', '^0.2', false], ['0.0.3', '^0.0.3', true], ['0.0.4', '^0.0.3', false], ['0.9.9', '^0', true],
  ['1.2.9', '~1.2', true], ['1.3.0', '~1.2', false], ['1.2.3', '~1.2.3', true], ['1.2.2', '~1.2.3', false], ['1.9.0', '~1', true],
  ['1.23.0-rc.0', '^1.22', false], ['1.23.0-rc.1', '^1.23.0-rc.0', true], ['1.23.0', '^1.23.0-rc.0', true], ['1.24.0-rc.0', '^1.23.0-rc.0', false],
  ['1.22.0', '^1.22', true], ['2.0.0', '^1', false],
];
for (const [v, r, ok] of cases) test(`${v} ${ok ? 'satisfies' : 'does not satisfy'} ${r}`, () => assert.equal(satisfies(v, r), ok));
