'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { finding, acceptRule, canAccept, KernelError, TIERS, SEVERITIES } = require('..');

test('tiers and severities', () => {
  assert.deepEqual([...TIERS], ['invariant', 'core', 'extension']);
  assert.deepEqual([...SEVERITIES], ['error', 'warn', 'info']);
});

test('finding keeps required fields and the optional ones given', () => {
  const f = finding({ severity: 'warn', rule: 'x', namespace: 'arch', tier: 'extension', message: 'm', line: 3, source: { file: 'a.dsl', line: 3, endLine: 3 }, other: 1 });
  assert.deepEqual(f, { severity: 'warn', rule: 'x', namespace: 'arch', tier: 'extension', message: 'm', line: 3, source: { file: 'a.dsl', line: 3, endLine: 3 } });
  assert.throws(() => finding({ severity: 'warn', rule: 'x', tier: 'core', message: 'm' }), (e) => e instanceof KernelError && /needs namespace/.test(e.message) && e.findings.length === 1);
  assert.throws(() => finding({ severity: 'loud', rule: 'x', namespace: 'a', tier: 'core', message: 'm' }), /Unknown severity "loud"/);
  assert.throws(() => finding({ severity: 'info', rule: 'x', namespace: 'a', tier: 'top', message: 'm' }), /Unknown tier "top"/);
});

test('@accept rule text names a namespace and a rule', () => {
  assert.deepEqual(acceptRule('many-events'), { namespace: 'eventline', rule: 'many-events' });
  assert.deepEqual(acceptRule('eventline.many-events'), { namespace: 'eventline', rule: 'many-events' });
  assert.deepEqual(acceptRule('arch.x'), { namespace: 'arch', rule: 'x' });
  for (const bad of ['', 'Arch.x', 'a.b.c', 'arch:x', 7]) assert.equal(acceptRule(bad), null, String(bad));
});

test('invariants cannot be accepted', () => {
  assert.equal(canAccept({ tier: 'invariant' }), false);
  assert.equal(canAccept({ tier: 'core' }), true);
  assert.equal(canAccept({ tier: 'extension' }), true);
});

test('KernelError lists every finding, one message per line', () => {
  const e = new KernelError([{ message: 'a' }, { message: 'b' }]);
  assert.ok(e instanceof Error);
  assert.equal(e.name, 'KernelError');
  assert.equal(e.message, 'a\nb');
});
