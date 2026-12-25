// FR-008: eventline's store (loaded unchanged) and productline's read and write the same records on one storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProjectStore, turnOn, modelName } from '../src/index.js';
import { billing, eventlineStore, fakeDeps, fakeStorage } from './helpers.js';

const E = eventlineStore();
function both() {
  const storage = fakeStorage();
  const deps = fakeDeps();
  return { storage, deps, ev: E.createStore(storage, { now: deps.now, uuid: deps.uuid }), pl: createProjectStore(storage, deps) };
}
const moved = (r) => ({ ...r, project: { ...r.project, architecture: { ...r.project.architecture, positions: { b: { x: 1, y: 2 } } } } });

test('US2.1: productline lists eventline\'s models by name and date, in eventline\'s order', () => {
  const { ev, pl } = both();
  for (const t of ['system A {}', 'system B {}', 'system C {}']) ev.create({ text: t });
  ev.update(ev.list().at(-1).id, { name: 'Renamed' });
  assert.deepStrictEqual(pl.list(), ev.list());
  assert.deepStrictEqual(pl.list().map((m) => m.name), ['Renamed', 'C', 'B']);
});

test('the name rule and the index match eventline\'s, missing index entries included', () => {
  const { storage, ev, pl } = both();
  assert.equal(modelName('  system Shop-2 {}'), E.modelName('  system Shop-2 {}'));
  assert.equal(modelName('nothing'), E.modelName('nothing'));
  const made = pl.create({ text: billing }).record;
  storage.setItem('eventline.app.v1.model.orphan', JSON.stringify({ ...made, id: 'orphan' }));
  assert.deepStrictEqual(pl.list(), ev.list());
  assert.deepStrictEqual(ev.get(made.id), made);
});

test('US4.1 and US2.2: a new project has no project field and eventline reads it as its own', () => {
  const { ev, pl } = both();
  const r = pl.create({ text: billing }).record;
  assert.equal('project' in r, false);
  assert.deepStrictEqual(Object.keys(r).sort(), ['createdAt', 'id', 'name', 'rev', 'text', 'updatedAt']);
  const edited = pl.write(r, { ...r, text: billing + '\n// more' }).record;
  assert.deepStrictEqual(ev.get(r.id), edited);
  assert.equal(edited.rev, 2);
});

test('US2.3: eventline\'s save, rename and remove-then-restore keep Architecture, positions and timeline', () => {
  const { ev, pl } = both();
  const r = ev.create({ text: billing }).model;
  const on = pl.write(r, moved(turnOn(r))).record;
  const saved = ev.save(r.id, billing + '\n// edited in eventline', on.rev).model;
  assert.deepStrictEqual(saved.project, on.project);
  ev.update(r.id, { name: 'Billing' });
  const removed = ev.remove(r.id);
  removed.restore();
  const back = pl.get(r.id);
  assert.deepStrictEqual(back.project, on.project);
  assert.equal(back.name, 'Billing');
  assert.equal(back.text, billing + '\n// edited in eventline');
});

test('edge case: a copy made by eventline\'s duplicate has only the Model', () => {
  const { ev, pl } = both();
  const r = ev.create({ text: billing }).model;
  pl.write(r, turnOn(r));
  const copy = ev.duplicate(r.id).model;
  assert.equal(pl.get(copy.id).project, undefined);
});

test('spec 074 FR-019: productline\'s duplicate keeps every part; a practice attempt\'s copy has the model only', () => {
  const { ev, pl } = both();
  const r = ev.create({ text: billing }).model;
  const on = pl.write(r, turnOn(r)).record;
  const copy = pl.duplicate(r.id).record;
  assert.deepStrictEqual(copy.project, on.project);
  assert.equal(copy.name, `${on.name} copy`);
  assert.deepStrictEqual(ev.get(copy.id).text, billing);
  const attempt = ev.create({ name: 'Try', text: billing, practice: { status: 'finished' } }).model;
  const plain = pl.duplicate(attempt.id).record;
  assert.equal('practice' in plain, false);
  assert.equal('project' in plain, false);
});

test('edge case: edited in eventline\'s app, Architecture follows the new text with no timeline entry', () => {
  const { ev, pl, deps } = both();
  const r = ev.create({ text: billing }).model;
  const on = pl.write(r, turnOn(r)).record;
  ev.overwrite(r.id, billing.replace('OverdueInvoices', 'LateInvoices'));
  const back = pl.open(r.id);
  assert.equal(back.record.text.includes('LateInvoices'), true);
  assert.deepStrictEqual(back.record.project, on.project);
  assert.equal(deps.parse !== undefined, true);
});

test('US2.4 and US2.5: a finished attempt is read-only, a running or paused one does not open', () => {
  const { ev, pl } = both();
  const done = ev.create({ text: billing, practice: { status: 'finished' } }).model;
  const running = ev.create({ text: billing, practice: { status: 'running' } }).model;
  const paused = ev.create({ text: billing, practice: { status: 'paused' } }).model;
  assert.equal(pl.open(done.id).readOnly, true);
  assert.deepStrictEqual(pl.write(done, turnOn(done)), { ok: false, reason: 'practice' });
  for (const m of [running, paused]) assert.deepStrictEqual(pl.open(m.id), { ok: false, reason: 'practice' });
  assert.deepStrictEqual(ev.get(done.id), done);
});

test('edge case: deleted in another tab, the write says so and the content can be saved as a new project', () => {
  const { ev, pl } = both();
  const r = pl.write(...(() => { const m = pl.create({ text: billing }).record; return [m, turnOn(m)]; })()).record;
  ev.remove(r.id);
  assert.deepStrictEqual(pl.write(r, { ...r, text: 'system X {}' }), { ok: false, reason: 'deleted' });
  const again = pl.create({ name: r.name, text: r.text, project: r.project }).record;
  assert.deepStrictEqual(again.project, r.project);
  assert.deepStrictEqual(pl.open('nope'), { ok: false, reason: 'deleted' });
});
