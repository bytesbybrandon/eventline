'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRegistry } = require('..');
const host = require('./fixtures/host');
const { rule, ext, messages } = require('./helpers');

const names = (r) => r.extensions.map((d) => d.namespace);
const load = (list, opts) => messages(() => createRegistry(list, opts));

test('load order follows requires; ties keep the given order', () => {
  const r = createRegistry([ext('front', { requires: { arch: '^1' } }), ext('arch'), ext('ops')]);
  assert.deepEqual(names(r), ['arch', 'front', 'ops']);
  assert.deepEqual(r.readable('front'), ['front', 'arch']);
});

test('cycles of two and of three', () => {
  assert.deepEqual(load([ext('front', { requires: { arch: '^1' } }), ext('arch', { requires: { front: '^1' } })]), ['Extensions front and arch require each other']);
  assert.deepEqual(load([ext('a', { requires: { b: '^1' } }), ext('b', { requires: { c: '^1' } }), ext('c', { requires: { a: '^1' } })]),
    ['Extensions a, b and c require each other: a requires b, b requires c, c requires a']);
  assert.deepEqual(load([ext('c', { requires: { a: '^1' } }), ext('a', { requires: { b: '^1' } }), ext('b', { requires: { c: '^1' } })]),
    ['Extensions c, a and b require each other: c requires a, a requires b, b requires c']);
});

test('missing and out-of-range requirements', () => {
  assert.deepEqual(load([ext('front', { requires: { arch: '^1' } })]), ['Extension front requires arch ^1, and arch is not loaded']);
  assert.deepEqual(load([ext('front', { requires: { arch: '^1' } }), ext('arch', { version: '2.0.0' })]), ['Extension front requires arch ^1, and arch 2.0.0 is loaded']);
});

test('the host meets a requirement on its namespace by its version', () => {
  assert.deepEqual(names(createRegistry([ext('arch', { requires: { eventline: '^1.22' } })], { host })), ['arch']);
  assert.deepEqual(load([ext('arch', { requires: { eventline: '^1.23' } })], { host }), ['Extension arch requires eventline ^1.23, and eventline 1.22.0 is loaded']);
  assert.deepEqual(names(createRegistry([ext('arch', { requires: { eventline: '^1.23' } })], { host: { ...host, version: '1.23.0' } })), ['arch']);
});

test('a namespace defined twice, also against the host', () => {
  assert.deepEqual(load([ext('arch'), ext('arch')]), ['Namespace arch is defined twice']);
  assert.deepEqual(load([{ ...host, namespace: 'eventline' }], { host }), ['Namespace eventline is defined twice']);
  assert.deepEqual(load([ext('kernel'), ext('Bad'), ext('front', { requires: { arch: '^1' } })]), [
    'Namespace kernel is reserved',
    '"Bad" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters',
    'Extension front requires arch ^1, and arch is not loaded',
  ]);
});

test('definitions outside the namespace', () => {
  assert.deepEqual(load([ext('arch', { profiles: { 'front:design': {} } })]), ['Extension arch defines a profile for front']);
  assert.deepEqual(load([ext('arch', { rules: [rule('front.x')] })]), ['Extension arch defines a rule for front']);
});

test('profiles outside, on invariants, unknown includes and unknown rules', () => {
  const p = (profile, requires = {}) => load([ext('front', { version: '1.0.0' }), ext('arch', { requires, profiles: { design: profile } })], { host });
  assert.deepEqual(p({ severity: { 'front.x': 'warn' } }), ['Profile arch:design sets front.x, and arch does not require front']);
  assert.deepEqual(p({ includes: ['front:y'] }), ['Profile arch:design includes front:y, and arch does not require front']);
  assert.deepEqual(p({ severity: { 'eventline.unreadable': 'warn' } }, { eventline: '^1' }), ['Profile arch:design cannot change invariant eventline.unreadable']);
  assert.deepEqual(p({ includes: ['eventline:nope'] }, { eventline: '^1' }), ['Profile arch:design includes eventline:nope, which is not loaded']);
  assert.deepEqual(p({ severity: { 'eventline.nope': 'warn' } }, { eventline: '^1' }), ['Profile arch:design sets eventline.nope, which is not a rule']);
});

test('every problem goes into one error as kernel invariants', () => {
  let err;
  try {
    createRegistry([ext('arch'), ext('arch'), ext('front', { requires: { ops: '^1' } })]);
  } catch (e) {
    err = e;
  }
  assert.equal(err.name, 'KernelError');
  assert.deepEqual(err.findings.map((f) => [f.rule, f.namespace, f.tier, f.severity]), [
    ['namespace-twice', 'kernel', 'invariant', 'error'],
    ['requirement-missing', 'kernel', 'invariant', 'error'],
  ]);
  assert.equal(err.message, 'Namespace arch is defined twice\nExtension front requires ops ^1, and ops is not loaded');
});

test('rules and profiles list host first, then load order', () => {
  const r = createRegistry([ext('arch', { requires: { eventline: '^1' }, rules: [rule('x')], profiles: { design: {} } })], { host });
  assert.deepEqual(r.rules().map((x) => `${x.namespace}.${x.id}`).slice(-2), ['eventline.unreadable', 'arch.x']);
  assert.ok(r.profiles().has('arch:design') && r.profiles().has('eventline:slicerm'));
  assert.equal(r.get('eventline').version, '1.22.0');
});
