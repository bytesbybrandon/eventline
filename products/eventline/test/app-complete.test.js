'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { suggest, namesFrom, SNIPPETS } = require('../site/app/complete.js');

test('two typed characters suggest matching names and snippets', () => {
  const r = suggest({ text: 'vi', caret: 2, names: [{ label: 'visit-logged', kind: 'event' }], forced: false });
  assert.deepEqual(r.items.map((i) => i.label), ['visit-logged', 'view']);
  assert.deepEqual([r.from, r.to], [0, 2]);
});
test('one character opens the list in a known place, and an empty word only when forced', () => {
  assert.deepEqual(suggest({ text: 'v', caret: 1, names: [], forced: false }).items.map((i) => i.label), ['view']);
  assert.equal(suggest({ text: '', caret: 0, names: [], forced: false }), null);
  assert.ok(suggest({ text: '', caret: 0, names: [], forced: true }).items.length);
});
test('hyphenated event names complete as one word', () => {
  const r = suggest({ text: 'on [item-ad', caret: 11, names: [{ label: 'item-added', kind: 'event' }], forced: false });
  assert.equal(r.from, 4); assert.equal(r.items[0].insert, 'item-added');
  assert.equal(r.items[0].caretOffset, 10);
});
test('nothing is suggested inside a comment or a string', () => {
  const names = [{ label: 'visit-logged', kind: 'event' }];
  assert.equal(suggest({ text: '// vi', caret: 5, names, forced: false }), null);
  assert.equal(suggest({ text: '"vi', caret: 3, names, forced: false }), null);
  assert.ok(suggest({ text: '// x\nvi', caret: 7, names, forced: false }));
});
test('a name already typed in full is not offered back', () => {
  const names = [{ label: 'item-added', kind: 'event' }];
  assert.equal(suggest({ text: 'item-added', caret: 10, names, forced: false }), null);
});
test('at most eight suggestions are returned', () => {
  const names = Array.from({ length: 20 }, (_, i) => ({ label: 'item-' + String.fromCharCode(97 + i), kind: 'event' }));
  assert.equal(suggest({ text: 'item', caret: 4, names, forced: false }).items.length, 8);
});
test('snippets report where the caret goes', () => {
  const s = SNIPPETS.find((i) => i.label === 'actor');
  assert.equal(s.insert.slice(0, s.caretOffset), 'actor ');
  const sys = SNIPPETS.find((i) => i.label === 'system');
  assert.equal(sys.insert, 'system  {\n  external: name (role)\n}');
});
test('namesFrom lists each model name once per kind', () => {
  assert.deepEqual(namesFrom(null), []);
  const model = {
    events: new Map([['a-b', {}]]),
    commands: [{ name: 'go' }, { name: 'go' }],
    views: [{ name: 'v' }], boundaries: [{ name: 'B' }], actors: [{ name: 'a-b' }],
  };
  assert.deepEqual(namesFrom(model).map((n) => n.kind + ':' + n.label), ['event:a-b', 'command:go', 'read model:v', 'boundary:B', 'actor:a-b']);
});
test('readmodel has a snippet', () => {
  assert.ok(SNIPPETS.some((s) => s.label === 'readmodel'));
  assert.ok(SNIPPETS.some((s) => s.label === 'view'));
});
test('policy snippet writes a named policy', () => {
  const s = SNIPPETS.find((i) => i.label === 'policy');
  assert.equal(s.insert, 'policy Name = event-name { id }\n  -> worker-name -> nextCommand(id)');
  assert.equal(s.caretOffset, 7);
});
test('event snippet declares an event', () => {
  const s = SNIPPETS.find((i) => i.label === 'event');
  assert.equal(s.insert, 'event event-name { id }');
  assert.equal(s.caretOffset, 6);
});
test('service has a snippet and declared services are offered as names', () => {
  const s = SNIPPETS.find((i) => i.label === 'service');
  assert.equal(s.insert, 'service  { team: name }', 'the service snippet suggests the one attribute with a meaning');
  assert.equal(s.caretOffset, 8);
  assert.equal(suggest({ text: 'serv', caret: 4, names: [], forced: false }).items[0].label, 'service');
  assert.deepEqual(namesFrom({ services: [{ name: 'Billing' }] }).map((n) => [n.label, n.kind]), [['Billing', 'service']]);
});

test('service kind: after kind: inside a service only the allowed values are offered, at once', () => {
  const at = (text, forced) => suggest({ text, caret: text.length, names: [{ label: 'Billing', kind: 'service' }], forced });
  const labels = (r) => r && r.items.map((i) => [i.label, i.kind]);
  assert.deepEqual(labels(at('service Billing { kind: ', true)), [['api', 'service kind'], ['gateway', 'service kind'], ['scheduler', 'service kind'], ['worker', 'service kind']]);
  assert.equal(at('service Billing { kind: ', false).items.length, 4, 'a few fixed values open with no prefix');
  const s = at('service Billing { team: payments, kind: s', false);
  assert.deepEqual(labels(s), [['scheduler', 'service kind']], 'one character is enough, and no names or snippets');
  assert.deepEqual([s.from, s.to, s.items[0].insert, s.items[0].caretOffset], [40, 41, 'scheduler', 9]);
  assert.equal(at('service Billing { kind: x', false), null);
  for (const text of ['actor User { kind: ', 'kind: ', 'service Billing { kind: api } kind: ']) {
    const r = at(text, true);
    assert.ok(!r || !r.items.some((i) => i.kind === 'service kind'), text);
  }
});

test('service kind: the values come from lib/keywords.js, not a copy', () => {
  const { SERVICE_KINDS } = require('../lib/keywords.js');
  assert.deepEqual(SERVICE_KINDS, ['api', 'worker', 'scheduler', 'gateway']);
  assert.equal(require('../lib').SERVICE_KINDS, SERVICE_KINDS);
  assert.deepEqual(suggest({ text: 'service B { kind: ', caret: 18, names: [], forced: true }).items.map((i) => i.label), [...SERVICE_KINDS].sort());
});


test('an annotation name offers annotations, and an unknown namespace nothing', () => {
  const names = [{ label: 'policyX', kind: 'command' }];
  for (const text of ['user -> go() @arch.po', 'user -> go() @my-tool.po']) assert.equal(suggest({ text, caret: text.length, names, forced: true }), null, text);
  const text = 'user -> go() @po';
  assert.deepEqual(suggest({ text, caret: text.length, names, forced: true }).items.map((i) => i.label), ['position']);
  assert.equal(suggest({ text: 'user -> go() po', caret: 15, names, forced: false }), null, 'and no template where no statement can start');
});
