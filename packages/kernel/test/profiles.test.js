'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRegistry, resolveProfiles } = require('..');
const example = require('@productline/kernel/example');
const host = require('./fixtures/host');
const { rule } = require('./helpers');

const registry = createRegistry([example, {
  namespace: 'deep', version: '1.0.0', requires: { eventline: '^1', example: '^1' },
  rules: [rule('deep-rule', { profile: 'mid', severity: 'warn' })],
  profiles: { mid: { includes: ['eventline:slicerm'] }, top: { includes: ['deep:mid'], demote: 'info', severity: { 'eventline.many-events': 'error' } } },
}], { host });

test('includes apply first, transitively, each profile once, then the list in order', () => {
  assert.deepEqual([...resolveProfiles(registry, ['eventline:slicerm']).names], ['eventline:eventmodeling', 'eventline:slicerm']);
  assert.deepEqual([...resolveProfiles(registry, ['deep:top', 'eventmodeling']).names], ['eventline:eventmodeling', 'eventline:slicerm', 'deep:mid', 'deep:top']);
});

test('always-on rules run under any list, others when their profile is in it', () => {
  const core = resolveProfiles(registry, ['core']);
  assert.ok(core.active('eventline', 'missing-event'));
  assert.ok(core.active('example', 'unowned-command'), 'a rule with no profile runs whenever its extension is loaded');
  assert.ok(!core.active('eventline', 'many-events'));
  const none = resolveProfiles(registry, ['example:strict']);
  assert.ok(none.active('eventline', 'missing-event'), 'core rules run without eventline:core');
  assert.ok(none.active('eventline', 'many-events'));
  assert.ok(!none.active('eventline', 'route-duplicate'));
  assert.ok(resolveProfiles(registry, ['deep:top']).active('eventline', 'route-duplicate'));
});

test('severity maps apply in order and later entries win', () => {
  const p = resolveProfiles(registry, ['eventline:eventmodeling', 'example:strict']);
  assert.equal(p.severity('example', 'unowned-command'), 'warn');
  assert.equal(p.severity('eventline', 'many-events'), 'warn');
  assert.equal(p.severity('eventline', 'slice-multiple-views'), 'info');
  assert.equal(resolveProfiles(registry, ['slicerm']).severity('eventline', 'slice-multiple-views'), 'warn');
});

test('demote sets info on rules the includes turn on, transitively, then the own severity map applies', () => {
  const w = resolveProfiles(registry, ['workshop']);
  assert.equal(w.severity('eventline', 'slice-multiple-views'), 'info');
  assert.equal(w.severity('eventline', 'missing-event'), 'error', 'always-on rules keep their severity');
  const top = resolveProfiles(registry, ['deep:top']);
  assert.equal(top.severity('eventline', 'route-duplicate'), 'info', 'brought in through mid and slicerm');
  assert.equal(top.severity('deep', 'deep-rule'), 'info');
  assert.equal(top.severity('eventline', 'many-events'), 'error');
});

test('bare names mean eventline; an unknown profile lists the loaded ones', () => {
  assert.deepEqual([...resolveProfiles(registry, ['eventmodeling']).names], ['eventline:eventmodeling']);
  assert.throws(() => resolveProfiles(registry, ['example:strct']), (e) => e.name === 'KernelError' && e.findings[0].rule === 'profile-unknown'
    && e.message === 'Unknown profile "example:strct". Loaded profiles: eventline:core, eventline:eventmodeling, eventline:slicerm, eventline:workshop, example:strict, deep:mid, deep:top');
});
