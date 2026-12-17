'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRegistry, runCarrier, ids } = require('..');
const example = require('@productline/kernel/example');
const host = require('./fixtures/host');

const registry = createRegistry([example], { host });
const elements = [
  { kind: 'command', name: 'postTweet', id: 'post-tweet', line: 1 },
  { kind: 'view', name: 'Feed', line: 5 },
  { kind: 'boundary', name: 'Tweet', line: 9 },
];
const model = { commands: [{ name: 'postTweet', id: 'post-tweet', line: 1 }] };
const at = (file, line) => ({ model, index: ids.createIndex(elements), file, line });

test('an annotation becomes one element fact with its source', () => {
  const r = runCarrier(registry, 'example', 'annotation', { name: 'owner', raw: ' team-a ', element: 'command:#post-tweet', kind: 'command' }, at('shop.dsl', 4));
  assert.deepEqual(r, { entries: [{ element: 'command:#post-tweet', name: 'owner', value: { team: 'team-a' }, source: { file: 'shop.dsl', line: 4, endLine: 4 } }], findings: [] });
});

test('an undeclared annotation suggests the nearest; a wrong kind names the allowed ones', () => {
  const r = runCarrier(registry, 'example', 'annotation', { name: 'ownr', raw: 'x', element: 'command:#post-tweet', kind: 'command' }, at('shop.dsl', 4));
  assert.deepEqual(r.entries, []);
  assert.deepEqual(r.findings, [{ severity: 'error', rule: 'annotation-unknown', namespace: 'kernel', tier: 'invariant', message: '@example.ownr is not an annotation of example; did you mean @example.owner?', source: { file: 'shop.dsl', line: 4, endLine: 4 } }]);
  const k = runCarrier(registry, 'example', 'annotation', { name: 'owner', raw: 'x', element: 'boundary:Tweet', kind: 'boundary' }, at('shop.dsl', 9));
  assert.equal(k.findings[0].message, '@example.owner goes on a command or a read model, not on a boundary');
  assert.equal(k.findings[0].rule, 'annotation-kind');
});

test('a parser report is an invariant parse finding in its namespace', () => {
  const r = runCarrier(registry, 'example', 'annotation', { name: 'owner', raw: 'Team A', element: 'command:#post-tweet', kind: 'command' }, at('shop.dsl', 4));
  assert.deepEqual(r.entries, []);
  assert.deepEqual(r.findings, [{ severity: 'error', rule: 'parse', namespace: 'example', tier: 'invariant', message: '"Team A" is not a team; use lowercase letters, digits and -', source: { file: 'shop.dsl', line: 4, endLine: 4 } }]);
});

test('a block gives facts and statements with lines in the file, and reports bad references there', () => {
  const text = '\n  // who owns what\n  owner #post-tweet team-a\n  note one unit\n  owner postTwet team-b\n';
  const r = runCarrier(registry, 'example', 'block', text, at('shop.dsl', 10));
  assert.deepEqual(r.entries, [
    { element: 'command:#post-tweet', name: 'owner', value: { team: 'team-a' }, source: { file: 'shop.dsl', line: 12, endLine: 12 } },
    { kind: 'note', text: 'one unit', source: { file: 'shop.dsl', line: 13, endLine: 13 } },
  ]);
  assert.deepEqual(r.findings, [{ severity: 'error', rule: 'reference-broken', namespace: 'kernel', tier: 'invariant', message: 'postTwet names no element; did you mean postTweet?', source: { file: 'shop.dsl', line: 14, endLine: 14 } }]);
});

test('a sidecar is read the same way from line 1 of its own file', () => {
  const r = runCarrier(registry, 'example', 'sidecar', 'owner Feed team-b', at('shop.example', 1));
  assert.deepEqual(r.entries, [{ element: 'view:Feed', name: 'owner', value: { team: 'team-b' }, source: { file: 'shop.example', line: 1, endLine: 1 } }]);
});

test('ctx holds a read-only model, ref, report and the position', () => {
  let seen;
  const probe = createRegistry([{ namespace: 'probe', version: '1.0.0', block: { parse: (text, ctx) => { seen = ctx; return []; } } }]);
  runCarrier(probe, 'probe', 'block', 'x', { model, index: ids.createIndex(elements), file: 'a.dsl', line: 7 });
  assert.equal(seen.file, 'a.dsl');
  assert.equal(seen.line, 7);
  assert.equal(seen.ref('Feed'), 'view:Feed');
  assert.equal(seen.model.commands[0].name, 'postTweet');
  assert.throws(() => { seen.model.commands[0].name = 'x'; }, /read only/);
  assert.throws(() => seen.model.commands.push({}), /read only/);
  assert.equal(model.commands.length, 1);
});

test('a namespace that is not loaded, or a carrier it does not parse, throws', () => {
  assert.throws(() => runCarrier(registry, 'arch', 'block', '', at('a', 1)), /Extension arch is not loaded/);
  const bare = createRegistry([{ namespace: 'bare', version: '1.0.0' }]);
  assert.throws(() => runCarrier(bare, 'bare', 'sidecar', '', at('a', 1)), /Extension bare has no sidecar parser/);
});
