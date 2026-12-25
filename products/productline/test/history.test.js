import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH } from 'archline-axi';
import { createProjectStore, createHistory, writeBurst, turnOn, openArchitecture } from '../src/index.js';
import { billing, fakeDeps, fakeStorage, parse } from './helpers.js';

const OVERDUE = 'el:read-model:billing.overdueinvoices';
const CMD = '\n  Customer -> closeInvoice(invoiceId: id) in Invoice(invoiceId)\n    --[default]--> [invoice-closed { invoiceId }]\n';

function tab(storage, deps) {
  const store = createProjectStore(storage, deps);
  const history = createHistory({ schedule: deps.schedule, onEnd: writeBurst(store, deps) });
  return { store, history };
}
function setup() {
  const storage = fakeStorage();
  const deps = fakeDeps();
  const a = tab(storage, deps);
  const r = a.store.create({ text: billing }).record;
  const on = a.store.write(r, turnOn(r)).record;
  const placed = a.store.write(on, { ...on, project: { ...on.project, architecture: { ...on.project.architecture, text: DEFAULT_ARCH + 'cache OverdueInvoices redis ttl 5m\n', positions: { [OVERDUE]: { x: 640, y: 220 } } } } }).record;
  return { storage, deps, a, r: placed };
}
// Types `insert` into the record's text at `at`, one character at a time, as a person would.
function type(history, record, insert, at = record.text.length) {
  let latest = record;
  for (let i = 1; i <= insert.length; i++) {
    const next = { ...latest, text: record.text.slice(0, at) + insert.slice(0, i) + record.text.slice(at) };
    history.edit(latest, next);
    latest = next;
  }
  return latest;
}
const POINT = billing.indexOf('\n  readmodel InvoiceStatus');
const timeline = (r) => r.project.architecture.timeline ?? [];

test('SC-004 and US1.6: typing a command one character at a time is one undo step and one timeline entry; undo removes both', () => {
  const { a, deps, r } = setup();
  type(a.history, r, CMD, POINT);
  assert.equal(deps.pending(), 1);
  deps.fire();
  const saved = a.store.get(r.id);
  assert.equal(saved.text.includes('closeInvoice'), true);
  assert.equal(timeline(saved).length, 1);
  assert.equal(a.history.size(), 1);
  assert.deepStrictEqual(saved.project.architecture.positions, { [OVERDUE]: { x: 640, y: 220 } });
  assert.ok(saved.project.architecture.text.includes('cache OverdueInvoices'));
  const back = a.store.apply(...a.history.undo()).record;
  assert.equal(back.text, r.text);
  assert.equal(timeline(back).length, 0);
  assert.deepStrictEqual(back.project.architecture.positions, r.project.architecture.positions);
  const again = a.store.apply(...a.history.redo()).record;
  assert.equal(again.text, saved.text);
  assert.equal(timeline(again).length, 1);
});

test('US1.2: positions and the cache stay through a model edit; US1.3: a half-typed line keeps the last good diagram', () => {
  const { a, deps, r } = setup();
  const latest = type(a.history, r, '\nreadmodel X(');
  a.history.flush();
  const saved = a.store.get(r.id);
  assert.equal(saved.text, latest.text);
  assert.equal(saved.project.drawn, billing);
  assert.equal(timeline(saved).length, 0);
  const open = openArchitecture(saved, { parse });
  assert.equal(open.from, 'drawn');
  assert.deepStrictEqual(open.doc.positions, { [OVERDUE]: { x: 640, y: 220 } });
  assert.equal(deps.pending(), 0);
});

test('FR-019: a burst ends on flush, on any other change, on undo and on a change from another tab', () => {
  const { a, deps, r } = setup();
  const t1 = type(a.history, r, '\n// a');
  a.history.change(t1, { ...t1, name: 'Named' });
  assert.equal(a.history.size(), 2);
  assert.equal(deps.pending(), 0);
  const now = a.store.get(r.id);
  type(a.history, now, '\n// b');
  a.history.undo();
  assert.equal(a.history.size(), 2);
  const now2 = a.store.get(r.id);
  type(a.history, now2, '\n// c');
  a.history.external(now2, ['positions']);
  assert.equal(deps.pending(), 0);
  assert.ok(a.store.get(r.id).text.endsWith('// c'));
});

test('FR-023: a text change from another tab clears the undo list; positions alone do not', () => {
  const { a, r } = setup();
  type(a.history, r, '\n// a');
  a.history.flush();
  a.history.external(r, ['positions']);
  assert.equal(a.history.size(), 1);
  a.history.external(r, ['architecture']);
  assert.equal(a.history.size(), 0);
  type(a.history, a.store.get(r.id), 'x');
  a.history.external(r, ['model']);
  assert.equal(a.history.size(), 0);
  assert.equal(a.history.undo(), null);
  assert.equal(a.history.redo(), null);
});

test('US6.4 and FR-022: one tab typing and one watching give one timeline entry', () => {
  const { storage, deps, a, r } = setup();
  const b = tab(storage, deps);
  type(a.history, r, CMD, POINT);
  deps.fire();
  const saved = a.store.get(r.id);
  b.history.external(saved, ['model']);
  b.history.flush();
  assert.equal(timeline(a.store.get(r.id)).length, timeline(saved).length);
  assert.equal(b.history.size(), 0);
});

test('undo keeps at most 100 steps', () => {
  const deps = fakeDeps();
  const h = createHistory({ schedule: deps.schedule, onEnd: (step) => ({ ok: true, record: step.after }) });
  for (let i = 0; i < 105; i++) h.change({ id: '1', text: String(i) }, { id: '1', text: String(i + 1) });
  assert.equal(h.size(), 100);
  assert.deepStrictEqual(h.undo(), [{ id: '1', text: '105' }, { id: '1', text: '104' }]);
});

test('a burst whose write fails is reported and not kept as a step', () => {
  const deps = fakeDeps();
  const h = createHistory({ schedule: deps.schedule, onEnd: () => ({ ok: false, reason: 'storage' }) });
  h.edit({ id: '1', text: '' }, { id: '1', text: 'a' });
  assert.deepStrictEqual(h.flush(), { ok: false, reason: 'storage' });
  assert.equal(h.size(), 0);
  assert.equal(h.flush(), null);
});

test('a burst from an empty model writes no entry, and the diagram is built from the new text', () => {
  const storage = fakeStorage();
  const deps = fakeDeps();
  const { store, history } = tab(storage, deps);
  const empty = store.create({ text: '' }).record;
  const on = store.write(empty, turnOn(empty)).record;
  type(history, on, 'system S {}');
  deps.fire();
  const saved = store.get(on.id);
  assert.equal(saved.text, 'system S {}');
  assert.equal(timeline(saved).length, 0);
  assert.equal(openArchitecture(saved, { parse }).ok, true);
});

test('undo keeps a box another tab moved, since positions alone do not clear the list', () => {
  const { storage, deps, a, r } = setup();
  const b = tab(storage, deps);
  type(a.history, r, '\n// a');
  a.history.flush();
  const now = a.store.get(r.id);
  const moved = b.store.write(now, { ...now, project: { ...now.project, architecture: { ...now.project.architecture, positions: { [OVERDUE]: { x: 1, y: 1 } } } } }).record;
  a.history.external(moved, ['positions']);
  const back = a.store.apply(...a.history.undo()).record;
  assert.equal(back.text, billing);
  assert.deepStrictEqual(back.project.architecture.positions, { [OVERDUE]: { x: 1, y: 1 } });
});

test('undo after a burst keeps a box another tab moved during that burst', () => {
  const { storage, deps, a, r } = setup();
  const b = tab(storage, deps);
  type(a.history, r, '\n// a');
  b.store.write(r, { ...r, project: { ...r.project, architecture: { ...r.project.architecture, positions: { [OVERDUE]: { x: 7, y: 7 } } } } });
  deps.fire();
  assert.deepStrictEqual(a.store.get(r.id).project.architecture.positions, { [OVERDUE]: { x: 7, y: 7 } });
  const back = a.store.apply(...a.history.undo()).record;
  assert.equal(back.text, billing);
  assert.deepStrictEqual(back.project.architecture.positions, { [OVERDUE]: { x: 7, y: 7 } });
});

test('a burst whose text ends where it started records no step and writes nothing', () => {
  const deps = fakeDeps();
  let ends = 0;
  const h = createHistory({ schedule: deps.schedule, onEnd: (step) => (ends++, { ok: true, record: step.after }) });
  const start = { id: 'a', text: 'system A {}' };
  h.edit(start, { ...start, text: 'system A {}x' });
  h.edit(start, { ...start, text: 'system A {}' });
  assert.equal(h.flush(), null);
  assert.equal(ends, 0);
  assert.equal(h.size(), 0);
});

test('undoing the first Add Architecture takes the part away, and redo brings it back', () => {
  const store = createProjectStore(fakeStorage(), fakeDeps());
  const model = store.create({ text: 'system A {}' }).record;
  const on = store.write(model, turnOn(model)).record;
  const undone = store.apply(on, model);
  assert.equal(undone.ok, true);
  assert.equal(undone.record.project?.architecture, undefined);
  const redone = store.apply(model, on);
  assert.equal(redone.record.project.architecture.on, true);
});
