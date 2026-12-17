'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { defineExtension } = require('..');
const { rule, ext, messages } = require('./helpers');

test("the issue's definition is returned frozen with every part", () => {
  const d = defineExtension({
    namespace: 'arch',
    version: '1.0.0',
    requires: { eventline: '^1.23' },
    annotations: { op: { on: ['command', 'view'], parse: (raw) => ({ rps: Number(raw) }) } },
    block: { parse: () => [] },
    sidecar: { parse: () => [] },
    rules: [rule('unit-mixed-profile', { severity: 'warn' })],
    profiles: { design: { includes: ['eventline:eventmodeling'], severity: {} } },
  });
  assert.ok(Object.isFrozen(d) && Object.isFrozen(d.rules[0]) && Object.isFrozen(d.profiles.design));
  assert.equal(d.annotations.op.parse('5').rps, 5);
  assert.deepEqual(Object.keys(d).sort(), ['annotations', 'block', 'namespace', 'profiles', 'requires', 'rules', 'sidecar', 'version']);
});

test('optional parts default to empty', () => {
  const d = defineExtension(ext('arch'));
  assert.deepEqual([d.requires, d.annotations, d.rules, d.profiles], [{}, {}, [], {}]);
});

test('namespaces: the id form, and eventline and kernel are reserved', () => {
  for (const ns of ['Arch', '1arch', 'a'.repeat(65)]) {
    assert.match(messages(() => defineExtension(ext(ns)))[0], /is not a namespace; use lowercase letters, digits and -/);
  }
  assert.deepEqual(messages(() => defineExtension(ext('eventline'))), ['Namespace eventline is reserved']);
  assert.deepEqual(messages(() => defineExtension(ext('kernel'))), ['Namespace kernel is reserved']);
});

test('versions and ranges', () => {
  assert.deepEqual(messages(() => defineExtension(ext('arch', { version: '1.2' }))), ['Version "1.2" of arch is not major.minor.patch']);
  assert.doesNotThrow(() => defineExtension(ext('arch', { version: '1.23.0-rc.0' })));
  assert.deepEqual(messages(() => defineExtension(ext('arch', { requires: { front: '>=1' } }))), ['Range ">=1" for front is not a version, ^range or ~range']);
});

test('annotations need parse and known kinds', () => {
  assert.deepEqual(messages(() => defineExtension(ext('arch', { annotations: { op: {} } }))), ['Annotation op needs a parse(text, ctx) function']);
  assert.match(messages(() => defineExtension(ext('arch', { annotations: { op: { on: ['table'], parse() {} } } })))[0], /^Annotation op: on lists element kinds from command, view/);
  assert.deepEqual(messages(() => defineExtension(ext('arch', { block: {} }))), ['block needs a parse(text, ctx) function']);
});

test('rules: fields, tiers and profiles', () => {
  assert.deepEqual(messages(() => defineExtension(ext('arch', { rules: [rule('x', { tier: 'invariant' })] }))), ['Rule x needs a tier: core or extension; only the host defines invariants']);
  assert.deepEqual(messages(() => defineExtension(ext('arch', { rules: [rule('x', { check: undefined, severity: 'loud' })] }))), ['Rule x needs a severity: error, warn, info', 'Rule x needs a check(view) function']);
  assert.deepEqual(messages(() => defineExtension(ext('arch', { rules: [rule('Bad')] }))), ['rules[0] needs an id in the id form, such as unit-mixed-profile']);
  assert.deepEqual(messages(() => defineExtension(ext('arch', { rules: [rule('x'), rule('x')] }))), ['Rule x is defined twice']);
  assert.deepEqual(messages(() => defineExtension(ext('arch', { rules: [rule('x', { profile: 'strict' })] }))), ['Rule x names profile strict, which arch does not define']);
  assert.doesNotThrow(() => defineExtension(ext('arch', { rules: [rule('x', { profile: 'core' })] })));
  assert.equal(defineExtension(ext('arch', { rules: [rule('arch.x')] })).rules[0].id, 'x');
});

test('profiles: includes, severity keys and demote', () => {
  const p = (profile) => () => defineExtension(ext('arch', { profiles: { design: profile } }));
  assert.deepEqual(messages(p({ includes: ['eventmodeling'] })), ['Profile design: includes is a list of namespace:name']);
  assert.deepEqual(messages(p({ severity: { x: 'warn' } })), ['Profile design: severity key x must be namespace.rule']);
  assert.deepEqual(messages(p({ severity: { 'arch.x': 'off' } })), ['Profile design: arch.x must be error, warn, info']);
  assert.deepEqual(messages(p({ demote: 'warn' })), ['Profile design: demote can only be info']);
  assert.deepEqual(Object.keys(defineExtension(ext('arch', { profiles: { 'arch:design': {} } })).profiles), ['design']);
});
