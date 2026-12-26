import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH } from 'archline-axi';
import { createProjectStore, turnOn, hide } from '../src/index.js';
import { billing, fakeDeps, fakeStorage } from './helpers.js';

function setup() {
  const storage = fakeStorage();
  const deps = fakeDeps();
  const store = createProjectStore(storage, deps);
  const r = store.create({ text: billing }).record;
  return { storage, deps, store, r, on: store.write(r, turnOn(r)).record };
}
const arch = (r) => r.project.architecture;
const withArch = (r, change) => ({ ...r, project: { ...r.project, architecture: { ...arch(r), ...change } } });
const entry = (id) => ({ id, at: '2026-12-25T00:00:00.000Z', name: 'n', summary: null, lines: { added: [], removed: [] },
  changes: { nodesAdded: [], nodesChanged: [], nodesRemoved: [], groupsAdded: [], groupsRemoved: [], edgesAdded: 0, edgesRemoved: 0, edgesChanged: 0 } });
const half = billing.replace('readmodel OverdueInvoices', 'readmodel OverdueInvoices(acc');

test('US4.3 and FR-010: turning Architecture on adds the default text and keeps rev', () => {
  const { r, on } = setup();
  assert.deepStrictEqual(on.project, { v: 1, architecture: { on: true, rev: 1, text: DEFAULT_ARCH } });
  assert.equal(on.rev, r.rev);
});

test('US4.4: hiding and showing keep choices and positions', () => {
  const { store, on } = setup();
  const moved = store.write(on, withArch(on, { text: DEFAULT_ARCH + 'cache OverdueInvoices redis ttl 5m\n', positions: { a: { x: 1, y: 2 } } })).record;
  const hidden = store.write(moved, hide(moved)).record;
  assert.equal(arch(hidden).on, false);
  const shown = store.write(hidden, turnOn(hidden)).record;
  assert.deepStrictEqual({ ...arch(shown) }, { ...arch(moved) });
});

test('US6.2: a box moved in one tab and the model typed in another are both kept, with no conflict', () => {
  const { store, on } = setup();
  const tabA = store.write(on, withArch(on, { positions: { a: { x: 1, y: 1 } } }));
  assert.equal(tabA.ok, true);
  const tabB = store.write(on, { ...on, text: billing + '\n// typed' });
  assert.equal(tabB.ok, true);
  assert.deepStrictEqual(arch(tabB.record).positions, { a: { x: 1, y: 1 } });
  assert.equal(tabB.record.text, billing + '\n// typed');
});

test('FR-026: the last move of each box wins; boxes this tab did not move stay as stored', () => {
  const { store, on } = setup();
  const base = store.write(on, withArch(on, { positions: { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } } })).record;
  store.write(base, withArch(base, { positions: { a: { x: 5, y: 5 }, b: { x: 0, y: 0 } } }));
  const mine = store.write(base, withArch(base, { positions: { a: { x: 0, y: 0 }, b: { x: 9, y: 9 } } })).record;
  assert.deepStrictEqual(arch(mine).positions, { a: { x: 5, y: 5 }, b: { x: 9, y: 9 } });
});

test('US6.3 and FR-025: both tabs changing one text is a conflict; keepMine saves the other with all its parts', () => {
  const { store, on } = setup();
  const theirs = store.write(on, withArch({ ...on, text: billing + '\n// theirs' }, { text: DEFAULT_ARCH + '# theirs\n', timeline: [entry('t1')] })).record;
  const mine = withArch({ ...on, text: billing + '\n// mine' }, { text: DEFAULT_ARCH + '# mine\n' });
  const c = store.write(on, mine);
  assert.equal(c.ok, false);
  assert.equal(c.reason, 'conflict');
  assert.deepStrictEqual(c.parts, ['model', 'architecture']);
  assert.deepStrictEqual(c.current, theirs);
  assert.deepStrictEqual(store.get(on.id), theirs);
  const kept = store.keepMine(mine);
  assert.equal(kept.ok, true);
  assert.equal(kept.record.text, billing + '\n// mine');
  assert.equal(arch(kept.record).text, DEFAULT_ARCH + '# mine\n');
  const copy = store.records().find((m) => m.name.endsWith(' (other tab)'));
  assert.equal(copy.text, theirs.text);
  assert.deepStrictEqual(copy.project, theirs.project);
  assert.deepStrictEqual(store.loadTheirs(on.id).record, kept.record);
});

test('two tabs saving in the same instant: the overwritten text is a conflict in either part, and keepMine keeps both', () => {
  const { storage, store, on } = setup();
  const mine = store.write(on, withArch({ ...on, text: billing + '\n// mine' }, { text: DEFAULT_ARCH + '# mine\n' })).record;
  assert.deepStrictEqual(store.lost(mine), []);
  // The other tab read the project before that save, so it wrote the same revisions.
  const over = (change) => storage.setItem('eventline.app.v1.model.' + mine.id, JSON.stringify(change));
  over(withArch(mine, { text: DEFAULT_ARCH + '# theirs\n' }));
  assert.deepStrictEqual(store.lost(mine), ['architecture']);
  over({ ...mine, text: billing + '\n// theirs' });
  assert.deepStrictEqual(store.lost(mine), ['model']);
  // Typing on, or moving a box, never writes over the other text.
  assert.equal(store.write(mine, { ...mine, text: billing + '\n// mine 2' }).reason, 'conflict');
  assert.equal(store.write(mine, withArch(mine, { positions: { a: { x: 1, y: 1 } } })).reason, 'conflict');
  assert.equal(store.keepMine(mine).record.text, billing + '\n// mine');
  assert.ok(store.records().some((m) => m.name.endsWith(' (other tab)') && m.text === billing + '\n// theirs'));
});

test('the same change in both tabs is no conflict; a user name wins; a followed name follows the text', () => {
  const { store, on } = setup();
  store.write(on, { ...on, text: 'system Same {}' });
  const same = store.write(on, { ...on, text: 'system Same {}' });
  assert.equal(same.ok, true);
  assert.equal(same.record.name, 'Same');
  const named = store.write(same.record, { ...same.record, name: 'Mine' }).record;
  assert.equal(store.write(named, { ...named, text: 'system Other {}' }).record.name, 'Mine');
});

test('the timeline: entries this tab removed are removed, appended are appended, the others kept, at most 100', () => {
  const { store, on } = setup();
  const base = store.write(on, withArch(on, { timeline: [entry('a'), entry('b')] })).record;
  store.write(base, withArch(base, { timeline: [entry('a'), entry('b'), entry('c')] }));
  const mine = store.write(base, withArch(base, { timeline: [entry('a'), entry('d')] })).record;
  assert.deepStrictEqual(arch(mine).timeline.map((e) => e.id), ['a', 'c', 'd']);
  const many = Array.from({ length: 100 }, (_, i) => entry(`x${i}`));
  const full = store.write(mine, withArch(mine, { timeline: [...arch(mine).timeline, ...many] })).record;
  assert.equal(arch(full).timeline.length, 100);
  assert.equal(arch(full).timeline.at(-1).id, 'x99');
});

test('FR-004: drawn holds the last text that drew while the text does not, and is dropped once it does', () => {
  const { store, on } = setup();
  const typing = store.write(on, { ...on, text: half }).record;
  assert.equal(typing.project.drawn, billing);
  const more = store.write(typing, { ...typing, text: half + 'x' }).record;
  assert.equal(more.project.drawn, billing);
  const fixed = store.write(more, { ...more, text: billing + '\n' }).record;
  assert.equal('drawn' in fixed.project, false);
});

test('a Model-only project never gets drawn', () => {
  const { store, r } = setup();
  const fresh = store.create({ text: billing }).record;
  assert.equal(store.write(fresh, { ...fresh, text: half }).record.project, undefined);
  assert.ok(r);
});

test('edge case: storage full or blocked gives the storage result and changes nothing', () => {
  const { storage, store, on } = setup();
  storage.full = true;
  assert.deepStrictEqual(store.write(on, { ...on, text: 'system X {}' }), { ok: false, reason: 'storage' });
  assert.deepStrictEqual(store.create({ text: 'system X {}' }), { ok: false, reason: 'storage' });
  storage.full = false;
  assert.deepStrictEqual(store.get(on.id), on);
});

test('edge cases: a newer or damaged project opens Model-only and is not written back until discarded', () => {
  for (const [project, reason] of [[{ v: 2, screens: { x: 1 } }, 'newer'], [{ v: 1, architecture: 'broken' }, 'damaged']]) {
    const { storage, store, on } = setup();
    const raw = { ...on, project };
    storage.setItem(`eventline.app.v1.model.${on.id}`, JSON.stringify(raw));
    const opened = store.open(on.id);
    assert.equal(opened.ok, true);
    assert.deepStrictEqual(opened.project, { ok: false, reason });
    const edited = store.write(raw, { ...raw, text: billing + '\n// model edit' });
    assert.equal(edited.ok, true);
    assert.deepStrictEqual(edited.record.project, project);
    assert.deepStrictEqual(store.write(raw, turnOn({ ...raw, project: { v: 1 } })), { ok: false, reason });
    const discarded = store.discardProject(on.id).record;
    assert.equal('project' in discarded, false);
  }
});

test('opening never writes, even with a stale drawn', () => {
  const { storage, store, on } = setup();
  const raw = JSON.stringify({ ...on, project: { ...on.project, drawn: billing } });
  storage.setItem(`eventline.app.v1.model.${on.id}`, raw);
  assert.deepStrictEqual(store.open(on.id).project, { ok: true });
  assert.equal(storage.getItem(`eventline.app.v1.model.${on.id}`), raw);
  const next = store.write(JSON.parse(raw), { ...JSON.parse(raw), name: 'N' }).record;
  assert.equal('drawn' in next.project, false);
});

test('unknown fields of the record and of project are kept', () => {
  const { storage, store, on } = setup();
  const raw = { ...on, extra: 1, project: { ...on.project, screens: { s: 1 } } };
  storage.setItem(`eventline.app.v1.model.${on.id}`, JSON.stringify(raw));
  const next = store.write(raw, { ...raw, text: billing + '\n' }).record;
  assert.equal(next.extra, 1);
  assert.deepStrictEqual(next.project.screens, { s: 1 });
});

test('meta lives at productline.v1.meta; remove gives a restore', () => {
  const { storage, store, on } = setup();
  assert.deepStrictEqual(store.meta(), {});
  assert.deepStrictEqual(store.setMeta({ last: on.id }), { ok: true, meta: { last: on.id } });
  assert.equal(storage.getItem('productline.v1.meta'), JSON.stringify({ last: on.id }));
  const gone = store.remove(on.id);
  assert.equal(store.get(on.id), null);
  gone.restore();
  assert.deepStrictEqual(store.get(on.id), on);
  assert.deepStrictEqual(store.remove('nope'), { ok: false, reason: 'deleted' });
});

test('findSame: the same name, text and shared Architecture; never a practice record', () => {
  const { storage, store, on } = setup();
  const shared = { name: on.name, text: on.text, project: { v: 1, architecture: { on: true, rev: 1, text: DEFAULT_ARCH, positions: {} } } };
  assert.equal(store.findSame(shared).id, on.id);
  assert.equal(store.findSame({ ...shared, name: 'Other' }), null);
  assert.equal(store.findSame({ ...shared, project: { v: 1, architecture: { ...shared.project.architecture, text: 'arch 1\n' } } }), null);
  assert.equal(store.findSame({ ...shared, project: { v: 1, architecture: { ...shared.project.architecture, positions: { a: { x: 1, y: 1 } } } } }), null);
  storage.setItem(`eventline.app.v1.model.${on.id}`, JSON.stringify({ ...on, practice: { status: 'finished' } }));
  assert.equal(store.findSame(shared), null);
});

test('deleted records and failed writes on the smaller paths', () => {
  const { storage, store, on } = setup();
  assert.deepStrictEqual(store.duplicate('nope'), { ok: false, reason: 'deleted' });
  assert.deepStrictEqual(store.discardProject('nope'), { ok: false, reason: 'deleted' });
  assert.deepStrictEqual(store.keepMine({ ...on, id: 'nope' }), { ok: false, reason: 'deleted' });
  assert.deepStrictEqual(store.apply({ ...on, id: 'nope' }, on), { ok: false, reason: 'deleted' });
  assert.equal(store.archlineDocument(), null);
  storage.full = true;
  assert.deepStrictEqual(store.setMeta({ a: 1 }), { ok: false, reason: 'storage' });
  assert.deepStrictEqual(store.keepMine(on), { ok: false, reason: 'storage' });
  storage.full = false;
  storage.setItem('productline.v1.meta', '[1]');
  assert.deepStrictEqual(store.meta(), {});
  storage.setItem('productline.v1.meta', '{');
  assert.deepStrictEqual(store.meta(), {});
});

test('a storage that throws on read is an empty one', () => {
  const broken = { get length() { throw new Error('blocked'); }, key: () => null, getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const store = createProjectStore(broken, fakeDeps());
  assert.deepStrictEqual(store.list(), []);
  assert.equal(store.archlineDocument(), null);
  assert.deepStrictEqual(store.create({ text: '' }), { ok: false, reason: 'storage' });
});

test('a tab with an old copy of a field it does not own leaves the stored one alone', () => {
  const { storage, store, on } = setup();
  const base = { ...on, project: { ...on.project, screens: { s: 1 } } };
  storage.setItem(`eventline.app.v1.model.${on.id}`, JSON.stringify({ ...base, project: { ...base.project, screens: { s: 2 } } }));
  const next = store.write(base, withArch(base, { positions: { a: { x: 1, y: 1 } } })).record;
  assert.deepStrictEqual(next.project.screens, { s: 2 });
  assert.deepStrictEqual(arch(next).positions, { a: { x: 1, y: 1 } });
});
