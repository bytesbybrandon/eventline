'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ids } = require('..');
const idForm = require('@productline/kernel/id-form');

const { createIndex, elementKey } = ids;
const msg = (r) => r.finding.message;

test('the id form is the one eventline 1.22 uses, from its own subpath', () => {
  assert.equal(idForm.ID, ids.ID);
  assert.equal(ids.ID.source, '^[a-z][a-z0-9-]{0,63}$');
  assert.ok(ids.isId(`a${'b'.repeat(63)}`));
  assert.ok(!ids.isId(`a${'b'.repeat(64)}`));
  for (const bad of ['Arch', '1arch', '', 'a_b', null]) assert.ok(!ids.isId(bad), String(bad));
});

test('the nine element kinds', () => {
  assert.deepEqual([...ids.KINDS], ['command', 'view', 'policy', 'boundary', 'event', 'context', 'actor', 'service', 'worker']);
});

test('element keys use #id when there is one, else the name', () => {
  assert.equal(elementKey({ kind: 'command', name: 'postTweet', id: 'post-tweet' }), 'command:#post-tweet');
  assert.equal(elementKey({ kind: 'command', name: 'postTweet' }), 'command:postTweet');
});

const post = { kind: 'command', name: 'postTweet', id: 'post-tweet', line: 3 };

test('#id and name both resolve to the #id key', () => {
  const ix = createIndex([post]);
  assert.deepEqual(ix.resolve('#post-tweet'), { key: 'command:#post-tweet' });
  assert.deepEqual(ix.resolve('postTweet'), { key: 'command:#post-tweet' });
});

test('a broken reference suggests the nearest within distance 2, or nothing', () => {
  const ix = createIndex([post]);
  const r = ix.resolve('#post-twet');
  assert.equal(msg(r), '#post-twet names no element; did you mean #post-tweet?');
  assert.deepEqual({ ...r.finding, message: undefined }, { severity: 'error', rule: 'reference-broken', namespace: 'kernel', tier: 'invariant', message: undefined });
  assert.equal(msg(ix.resolve('#nothing-like-it')), '#nothing-like-it names no element');
  assert.equal(msg(ix.resolve('posttweet')), 'posttweet names no element; did you mean postTweet?');
});

test('ambiguous names, in contexts, outside one, across kinds and with three', () => {
  const two = createIndex([
    { kind: 'command', name: 'postTweet', context: 'Billing', line: 5 },
    { kind: 'command', name: 'postTweet', context: 'Social', line: 30 },
  ]);
  const r = two.resolve('postTweet');
  assert.equal(msg(r), 'postTweet names two commands, in Billing (line 5) and Social (line 30); use an id');
  assert.equal(r.finding.rule, 'reference-ambiguous');
  assert.equal(r.finding.tier, 'invariant');
  const mixed = createIndex([{ kind: 'command', name: 'postTweet', line: 5 }, { kind: 'command', name: 'postTweet', context: 'Social', line: 30 }]);
  assert.equal(msg(mixed.resolve('postTweet')), 'postTweet names two commands, on line 5 and in Social (line 30); use an id');
  const kinds = createIndex([{ kind: 'command', name: 'Order', line: 3 }, { kind: 'view', name: 'Order', context: 'Sales', line: 9 }]);
  assert.equal(msg(kinds.resolve('Order')), 'Order names two elements, a command on line 3 and a read model in Sales (line 9); use an id');
  assert.deepEqual(kinds.resolve('Order', ['view']), { key: 'view:Order' });
  const three = createIndex([1, 2, 3].map((n) => ({ kind: 'event', name: 'paid', context: `C${n}`, line: n })));
  assert.equal(msg(three.resolve('paid')), 'paid names three events, in C1 (line 1), C2 (line 2) and C3 (line 3); use an id');
  const actor = createIndex([{ kind: 'actor', name: 'x', line: 1 }, { kind: 'event', name: 'x', line: 2 }]);
  assert.equal(msg(actor.resolve('x')), 'x names two elements, an actor on line 1 and an event on line 2; use an id');
});

test('two unnamed policies on one trigger are ambiguous by their label', () => {
  const ix = createIndex([{ kind: 'policy', name: 'invoice-paid', line: 4 }, { kind: 'policy', name: 'invoice-paid', line: 9 }]);
  assert.equal(msg(ix.resolve('invoice-paid')), 'invoice-paid names two policies, on line 4 and on line 9; use an id');
});

test('a shared id is ambiguous; a kind restriction narrows matches', () => {
  const ix = createIndex([{ kind: 'command', name: 'a', id: 'x', line: 1 }, { kind: 'view', name: 'b', id: 'x', line: 2 }]);
  assert.equal(msg(ix.resolve('#x')), '#x names two elements, a command on line 1 and a read model on line 2; use an id');
  assert.deepEqual(ix.resolve('#x', ['command']), { key: 'command:#x' });
  assert.equal(msg(ix.resolve('a', ['view'])), 'a names no element; did you mean b?');
});

test('keyOf reports a fact on one of two same-named elements with no id', () => {
  const a = { kind: 'command', name: 'postTweet', context: 'Billing', line: 5 };
  const b = { kind: 'command', name: 'postTweet', context: 'Social', line: 30 };
  const ix = createIndex([a, b, post, { kind: 'view', name: 'Feed', line: 40 }]);
  assert.equal(msg(ix.keyOf(a)), 'postTweet names three commands, on line 3, in Billing (line 5) and in Social (line 30); use an id');
  assert.deepEqual(ix.keyOf(post), { key: 'command:#post-tweet' });
  assert.deepEqual(ix.keyOf({ kind: 'view', name: 'Feed', line: 40 }), { key: 'view:Feed' });
});
