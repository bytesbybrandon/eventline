'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOverlay, createView, createRegistry } = require('..');

const src = (file, line) => ({ file, line, endLine: line });

test('facts and statements merge into the issue shape, with fact sources beside it', () => {
  const r = buildOverlay('arch', [
    { element: 'command:#post-tweet', name: 'op', value: { rps: 2000 }, source: src('shop.dsl', 4) },
    { kind: 'unit', name: 'Social', source: src('shop.arch', 3) },
    { element: 'command:#post-tweet', name: 'team', value: 'a', source: src('shop.arch', 5) },
  ]);
  assert.deepEqual(r.overlay, {
    namespace: 'arch',
    elements: { 'command:#post-tweet': { op: { rps: 2000 }, team: 'a' } },
    statements: [{ kind: 'unit', name: 'Social', source: src('shop.arch', 3) }],
  });
  assert.deepEqual(r.sources, { 'command:#post-tweet': { op: src('shop.dsl', 4), team: src('shop.arch', 5) } });
  assert.deepEqual(r.findings, []);
});

test('one fact written twice is reported and the first kept', () => {
  const r = buildOverlay('example', [
    { element: 'command:#post-tweet', name: 'owner', value: 1, source: src('shop.dsl', 4) },
    { element: 'command:#post-tweet', name: 'owner', value: 2, source: src('shop.example', 2) },
  ]);
  assert.equal(r.overlay.elements['command:#post-tweet'].owner, 1);
  assert.deepEqual(r.findings, [{ severity: 'error', rule: 'fact-twice', namespace: 'kernel', tier: 'invariant', message: 'owner on command:#post-tweet is written twice, at shop.dsl:4 and shop.example:2', source: src('shop.example', 2) }]);
});

const ext = (namespace, requires = {}) => ({ namespace, version: '1.0.0', requires });
const registry = createRegistry([ext('arch'), ext('front', { arch: '^1' }), ext('back')]);
const overlays = { arch: { namespace: 'arch', elements: { k: { a: 1 } }, statements: [] } };

test('a view reads its own and required overlays, read only, and nothing else', () => {
  const front = createView(registry, 'front', { model: { commands: [] }, overlays });
  assert.equal(front.overlay('arch').elements.k.a, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(front.overlay('front'))), { namespace: 'front', elements: {}, statements: [] });
  assert.throws(() => front.overlay('back'), /Extension front cannot read the overlay of back; it does not require back/);
  assert.throws(() => { front.overlay('arch').elements.k.a = 2; }, /read only/);
  assert.throws(() => { front.model.commands = null; }, /read only/);
  const arch = createView(registry, 'arch', { model: {}, overlays });
  assert.throws(() => arch.overlay('front'), /Extension arch cannot read the overlay of front/);
});
