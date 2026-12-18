'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRegistry, runRules, resolveProfiles } = require('..');
const example = require('@productline/kernel/example');
const host = require('./fixtures/host');
const { rule } = require('./helpers');

const model = { commands: [{ name: 'postTweet', id: 'post-tweet', line: 1 }, { name: 'follow', line: 7 }] };
const overlays = { example: { namespace: 'example', elements: { 'command:#post-tweet': { owner: { team: 'a' } } }, statements: [] } };

test('rules run on their views and findings are completed', () => {
  const registry = createRegistry([example], { host });
  assert.deepEqual(runRules(registry, { model, overlays }), [
    { severity: 'info', rule: 'unowned-command', namespace: 'example', tier: 'extension', message: 'Command follow has no owner', line: 7, category: 'ownership' },
  ]);
});

test('with profiles, inactive rules are dropped and severity comes from the profiles', () => {
  const registry = createRegistry([example], { host });
  const strict = resolveProfiles(registry, ['example:strict']);
  assert.equal(runRules(registry, { model, overlays, profiles: strict })[0].severity, 'warn');
  const many = createRegistry([], { host: { ...host, rules: [...host.rules.filter((r) => r.id !== 'many-events'), { ...host.rules[1], check: () => [{ message: 'm' }] }] } });
  assert.equal(runRules(many, { model }).length, 1, 'host rules with a check run');
  assert.deepEqual(runRules(many, { model, profiles: resolveProfiles(many, ['core']) }), []);
});

test('a check may report another rule of its namespace, but not one outside it', () => {
  const ext = (check) => createRegistry([{ namespace: 'arch', version: '1.0.0', rules: [rule('a', { check }), rule('b', { severity: 'error', category: 'other', check: undefined, tier: 'core' })].map((r) => (r.check ? r : { ...r, check: () => [] })) }]);
  assert.deepEqual(runRules(ext(() => [{ message: 'x', rule: 'b' }]), {}).map((f) => [f.rule, f.severity, f.tier, f.category]), [['b', 'error', 'core', 'other']]);
  const failed = (cause, message) => [{ severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant', message, line: null, endLine: null, subject: null, category: null, cause }];
  assert.deepEqual(runRules(ext(() => [{ message: 'x', rule: 'zz' }]), {}), failed('rule-outside', 'Rule arch.a failed: Rule arch.a reported zz, which is not a rule of arch'));
  assert.deepEqual(runRules(ext(() => [{ message: 'x', namespace: 'front' }]), {}), failed('rule-outside', 'Rule arch.a failed: Rule arch.a reported a finding for front'));
});

test('a rule that throws, reports outside its namespace or reports a bad shape is one rule-failed, and the other rules still run', () => {
  const two = (check) => createRegistry([{ namespace: 'arch', version: '1.0.0', rules: [rule('a', { check }), rule('b', { check: () => [{ message: 'from b' }] })] }]);
  const cases = [
    [() => { throw new Error('boom'); }, 'thrown', 'Rule arch.a failed: boom'],
    [() => [{ message: 'kept?' }, { message: 'x', namespace: 'front' }], 'rule-outside', 'Rule arch.a failed: Rule arch.a reported a finding for front'],
    [() => [{ message: 'kept?' }, { message: '' }], 'finding-shape', 'Rule arch.a failed: A finding needs message'],
  ];
  for (const [check, cause, message] of cases) {
    const out = runRules(two(check), {});
    assert.deepEqual(out.map((f) => [f.rule, f.namespace, f.tier, f.cause, f.message]), [['rule-failed', 'kernel', 'invariant', cause, message], ['b', 'arch', 'extension', undefined, 'from b']], cause);
  }
});

test('with profiles, a rule that is off is skipped without calling its check (#161)', () => {
  const calls = [];
  const spy = (id) => () => { calls.push(id); return [{ message: id }]; };
  const registry = createRegistry([], { host: { ...host, rules: host.rules.map((r) => (r.id === 'many-events' || r.id === 'missing-event' ? { ...r, check: spy(r.id) } : r)) } });
  assert.deepEqual(runRules(registry, { model, profiles: resolveProfiles(registry, ['core']) }).map((f) => f.rule), ['missing-event']);
  assert.deepEqual(calls, ['missing-event']);
  calls.length = 0;
  assert.deepEqual(runRules(registry, { model, profiles: resolveProfiles(registry, ['eventmodeling']) }).map((f) => f.rule), ['missing-event', 'many-events']);
  assert.deepEqual(calls, ['missing-event', 'many-events']);
  calls.length = 0;
  runRules(registry, { model });
  assert.deepEqual(calls, ['missing-event', 'many-events'], 'without profiles every check runs');
});

test('a check that reports a rule of another profile is one rule-failed with cause profile-outside, and the next rule runs (#161)', () => {
  const registry = createRegistry([], { host: { ...host, rules: host.rules.map((r) => {
    if (r.id === 'many-events') return { ...r, check: () => [{ message: 'ok', rule: 'slice-multiple-views' }, { message: 'x', rule: 'route-duplicate' }] };
    if (r.id === 'route-duplicate') return { ...r, check: () => [{ message: 'dup' }] };
    return r;
  }) } });
  assert.deepEqual(runRules(registry, { model, profiles: resolveProfiles(registry, ['slicerm']) }), [
    { severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant', message: 'Rule eventline.many-events failed: Rule eventline.many-events reported eventline.route-duplicate, which is in profile slicerm, not eventmodeling', line: null, endLine: null, subject: null, category: null, cause: 'profile-outside' },
    { severity: 'warn', rule: 'route-duplicate', namespace: 'eventline', tier: 'core', message: 'dup', category: 'hints' },
  ]);
  assert.equal(runRules(registry, { model })[0].cause, 'profile-outside', 'enforced without profiles too');
});
