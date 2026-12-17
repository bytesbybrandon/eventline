'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSourceMap } = require('..');

test('lines of the joined text and of a sidecar map back to their files', () => {
  const m = createSourceMap();
  m.add('model', { line: 1, count: 10, file: 'orders.dsl', fileLine: 1 });
  m.add('model', { line: 11, count: 5, file: 'payments.dsl', fileLine: 1 });
  m.add('ops.arch', { line: 1, count: 8, file: 'ops.arch' });
  assert.deepEqual(m.locate('model', 12), { file: 'payments.dsl', line: 2, endLine: 2 });
  assert.deepEqual(m.locate('model', 3, 6), { file: 'orders.dsl', line: 3, endLine: 6 });
  assert.deepEqual(m.locate('model', 9, 13), { file: 'orders.dsl', line: 9, endLine: 10 });
  assert.deepEqual(m.locate('ops.arch', 4), { file: 'ops.arch', line: 4, endLine: 4 });
  assert.equal(m.locate('model', 16), null);
  assert.equal(m.locate('nothing', 1), null);
});
