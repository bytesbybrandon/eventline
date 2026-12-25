// The spec's paper test (spec 069, "Paper test"), run: one saved eventline model and one saved archline document,
// through eventline's own store, productline's store and archline's engine. Both use billing.dsl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH, DOC_VERSION, decodeDocument, encodeDocument, importEventlineDsl } from 'archline';
import { createProjectStore, createHistory, writeBurst, turnOn, openArchitecture, archlineOffer, bringIn } from '../src/index.js';
import { billing, eventlineStore, fakeDeps, fakeStorage, parse } from './helpers.js';

const CACHE = `${DEFAULT_ARCH}cache OverdueInvoices redis ttl 5m\n`;
const BY_NAME = 'el:read-model:billing.overdueinvoices';
const MOVED = { x: 640, y: 220 };
const storage = fakeStorage();
const deps = fakeDeps();
const ev = eventlineStore().createStore(storage, { now: deps.now, uuid: deps.uuid });
const pl = createProjectStore(storage, deps);
const history = createHistory({ schedule: deps.schedule, onEnd: writeBurst(pl, deps) });
const edited = `${billing}\n// edited in eventline's app\n`;
const archOf = (r) => r.project.architecture;
const unknownRefs = (opened) => opened.diagnostics.filter((d) => d.rule === 'unknown-reference').map((d) => d.message);

// archline's saved document: the same model, the cache line, and OverdueInvoices moved by hand.
function archlineDocument(text) {
  const source = importEventlineDsl(text, { parse, name: 'billing.dsl' }).value.source;
  return encodeDocument(decodeDocument(JSON.stringify({ version: DOC_VERSION, arch: CACHE, source, positions: { [BY_NAME]: MOVED }, history: [] }), { parse }).value);
}
function open(text, positions) {
  return openArchitecture({ id: 'p', text, project: { v: 1, architecture: { on: true, rev: 1, text: CACHE, positions } } }, { parse });
}

test('paper test: a model saved in eventline', async (t) => {
  const saved = ev.create({ text: billing }).model;
  let project;

  await t.test('open it in productline: the record is read as it is, with no project field', () => {
    const opened = pl.open(saved.id);
    assert.deepStrictEqual(opened.record, saved);
    assert.equal(opened.project, null);
  });

  await t.test('turn on Architecture: the default text is added and rev stays', () => {
    project = pl.write(saved, turnOn(saved)).record;
    assert.deepStrictEqual(archOf(project), { on: true, rev: 1, text: DEFAULT_ARCH });
    assert.equal(project.rev, saved.rev);
  });

  await t.test('edit the model in eventline\'s app: its store saves the record it read plus the text, so project is kept', () => {
    const after = ev.save(saved.id, edited, project.rev).model;
    assert.deepStrictEqual(after.project, project.project);
    assert.equal(pl.get(saved.id).text, edited);
  });

  await t.test('duplicate it in eventline\'s app: the copy has only the Model', () => {
    const copy = ev.duplicate(saved.id).model;
    assert.equal(pl.open(copy.id).project, null);
  });
});

test('paper test: a document saved in archline', async (t) => {
  storage.setItem('archline.document', archlineDocument(edited));
  let project;

  await t.test('bring it in: the model text matches, so Architecture is added to that project', () => {
    assert.equal(archlineOffer(pl).name, 'BillingPlatform');
    const r = bringIn(pl, { parse });
    assert.equal(r.added, true);
    // The project above already has Architecture (FR-040), so the design goes to eventline's copy, which has the same text.
    assert.equal(r.record.name, 'BillingPlatform copy');
    assert.deepStrictEqual(archOf(r.record).positions, { [BY_NAME]: MOVED });
    assert.equal(archOf(r.record).text, CACHE);
    assert.equal(archlineOffer(pl), null);
    project = r.record;
  });

  await t.test('type half a line: the text does not parse, and drawn keeps the last good text', () => {
    const half = { ...project, text: `${project.text}readmodel Late(` };
    history.edit(project, half);
    deps.fire();
    project = pl.get(project.id);
    assert.equal(project.text, half.text);
    assert.equal(project.project.drawn, edited);
  });

  await t.test('reload then: decodeDocument would refuse the half-typed text; Architecture opens from drawn', () => {
    const doc = JSON.stringify({ version: DOC_VERSION, arch: CACHE, source: { kind: 'eventline', name: null, text: project.text }, positions: {}, history: [] });
    assert.equal(decodeDocument(doc, { parse }).ok, false);
    const opened = openArchitecture(pl.open(project.id).record, { parse });
    assert.equal(opened.ok, true);
    assert.equal(opened.from, 'drawn');
    assert.deepStrictEqual(opened.doc.positions, { [BY_NAME]: MOVED });
  });

  await t.test('retype OverdueInvoices as LateInvoices: the box gets a new key and place; the cache line names nothing', () => {
    const opened = open(billing.replaceAll('OverdueInvoices', 'LateInvoices'), { [BY_NAME]: MOVED });
    assert.equal(opened.ok, true);
    assert.deepStrictEqual(opened.unplaced, [BY_NAME]);
    assert.equal(unknownRefs(opened).length, 1);
    assert.ok(opened.doc.arch.includes('cache OverdueInvoices'));
  });

  await t.test('the same, when it had @id(overdue-invoices) from the start: nothing is lost', () => {
    const withId = billing.replace('daysLate: number }', 'daysLate: number } @id(overdue-invoices)');
    const before = open(withId, {});
    const key = before.doc.draft.nodes.find((n) => n.label === 'OverdueInvoices').key;
    const idText = `${DEFAULT_ARCH}cache #overdue-invoices redis ttl 5m\n`;
    const renamed = openArchitecture({ id: 'p', text: withId.replaceAll('OverdueInvoices', 'LateInvoices'), project: { v: 1, architecture: { on: true, rev: 1, text: idText, positions: { [key]: MOVED } } } }, { parse });
    assert.equal(renamed.ok, true);
    assert.deepStrictEqual(renamed.unplaced, []);
    assert.deepStrictEqual(unknownRefs(renamed), []);
  });

  await t.test('add that @id later: the key changes from the name to the id, so the box moves once; the old position is kept', () => {
    const withId = billing.replace('daysLate: number }', 'daysLate: number } @id(overdue-invoices)');
    const opened = open(withId, { [BY_NAME]: MOVED });
    assert.equal(opened.ok, true);
    assert.deepStrictEqual(opened.unplaced, [BY_NAME]);
    assert.deepStrictEqual(opened.doc.positions, { [BY_NAME]: MOVED });
  });
});
