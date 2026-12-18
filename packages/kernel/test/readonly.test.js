'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readonly } = require('../lib/readonly');

test('objects and arrays read through and refuse writes, leaving the original unfrozen', () => {
  const model = { commands: [{ name: 'a' }], frozen: Object.freeze({ x: 1 }) };
  const r = readonly(model);
  assert.equal(r.commands.map((c) => c.name).join(), 'a');
  assert.equal(r.frozen.x, 1);
  assert.throws(() => { r.commands[0].name = 'b'; }, /read only/);
  assert.throws(() => r.commands.push({}), /read only/);
  assert.throws(() => { delete r.commands; }, /read only/);
  assert.ok(!Object.isFrozen(model));
  assert.equal(readonly(model), r, 'one wrapper per object');
});

test('Map and Set read through, iterate read only, and refuse mutation', () => {
  const events = new Map([['paid', { by: ['a'] }]]);
  const tags = new Set([{ t: 1 }]);
  const r = readonly({ events, tags });
  assert.equal(r.events.size, 1);
  assert.ok(r.events.has('paid'));
  assert.deepEqual([...r.events.keys()], ['paid']);
  assert.throws(() => { r.events.get('paid').by.push('b'); }, /read only/);
  for (const [, v] of r.events) assert.throws(() => { v.by = []; }, /read only/);
  r.events.forEach((v) => assert.throws(() => { v.by = []; }, /read only/));
  assert.throws(() => r.events.set('x', 1), /read only/);
  assert.throws(() => r.tags.add(1), /read only/);
  assert.throws(() => r.tags.clear(), /read only/);
  for (const x of r.tags) assert.throws(() => { x.t = 2; }, /read only/);
  assert.equal(events.size, 1);
});

test('a Map and a Set from another realm read through and refuse writes (#161)', () => {
  const vm = require('node:vm');
  const { map, set } = vm.runInNewContext('({ map: new Map([["a", { n: 1 }]]), set: new Set(["x"]) })');
  const r = readonly({ map, set });
  assert.equal(r.map.get('a').n, 1);
  assert.ok(r.map.has('a'));
  assert.equal(r.map.size, 1);
  assert.ok(r.set.has('x'));
  assert.deepEqual([...r.set], ['x']);
  assert.throws(() => r.map.set('b', 2), /read only/);
  assert.throws(() => r.set.add('y'), /read only/);
  assert.throws(() => { r.map.get('a').n = 2; }, /read only/);
});
