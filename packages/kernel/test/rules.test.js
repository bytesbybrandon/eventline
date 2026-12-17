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
  assert.throws(() => runRules(ext(() => [{ message: 'x', rule: 'zz' }]), {}), /Rule arch.a reported zz, which is not a rule of arch/);
  assert.throws(() => runRules(ext(() => [{ message: 'x', namespace: 'front' }]), {}), /Rule arch.a reported a finding for front/);
});
