import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH, DOC_VERSION, decodeDocument, encodeDocument, importEventlineDsl } from 'archline-axi';
import { createProjectStore, projectFile, cliFiles, readFiles, archlineOffer, bringIn, turnOn, hide, fnv1a } from '../src/index.js';
import { billing, fakeDeps, fakeStorage, parse } from './helpers.js';

const OVERDUE = 'el:read-model:billing.overdueinvoices';
const CACHE = `${DEFAULT_ARCH}cache OverdueInvoices redis ttl 5m\n`;
function setup() {
  const storage = fakeStorage();
  const deps = fakeDeps();
  return { storage, deps, store: createProjectStore(storage, deps) };
}
// A document as archline's app saves it, with a moved box and one timeline entry from a real edit.
function archlineDoc(text = billing, arch = CACHE) {
  const source = text == null ? null : importEventlineDsl(text, { parse, name: 'billing.dsl' }).value.source;
  const doc = decodeDocument(JSON.stringify({ version: DOC_VERSION, arch, source, positions: text == null ? {} : { [OVERDUE]: { x: 640, y: 220 } }, history: [] }), { parse }).value;
  return encodeDocument(doc);
}
const project = (r) => ({ ...turnOn(r), project: { v: 1, architecture: { on: false, rev: 2, text: CACHE, positions: { a: { x: 1, y: 2 } }, timeline: [] } } });

test('US5.4 and FR-033: the project file brings back every part, hidden aspects included, as a new project', () => {
  const { store } = setup();
  const r = store.create({ text: billing }).record;
  const saved = store.write(r, project(r)).record;
  const file = projectFile(saved);
  assert.equal(file.name, 'BillingPlatform.productline.json');
  assert.deepStrictEqual(JSON.parse(file.text), { productline: 1, name: saved.name, text: billing, project: saved.project });
  const read = readFiles([file], { parse });
  assert.deepStrictEqual(read, { ok: true, records: [{ name: saved.name, text: billing, project: saved.project }] });
  const opened = store.create(read.records[0]).record;
  assert.notEqual(opened.id, saved.id);
  assert.deepStrictEqual(opened.project, saved.project);
});

test('FR-034: files for the command line are shop.dsl, and shop.arch while Architecture is on', () => {
  const r = { id: '1', name: 'Shop', text: 'system Shop {}', rev: 1 };
  assert.deepStrictEqual(cliFiles(r), [{ name: 'Shop.dsl', text: 'system Shop {}' }]);
  const on = turnOn(r);
  assert.deepStrictEqual(cliFiles(on), [{ name: 'Shop.dsl', text: 'system Shop {}' }, { name: 'Shop.arch', text: DEFAULT_ARCH }]);
  assert.deepStrictEqual(cliFiles(hide(on)), [{ name: 'Shop.dsl', text: 'system Shop {}' }]);
  assert.equal(cliFiles({ ...r, name: 'My shop / v2' })[0].name, 'My-shop-v2.dsl');
});

test('US5.5 and FR-035: shop.dsl and shop.arch together are one project; a .arch alone is refused', () => {
  const read = readFiles([{ name: 'shop.arch', text: CACHE }, { name: 'shop.dsl', text: billing.replace(/\n/g, '\r\n') }], { parse });
  assert.deepStrictEqual(read, { ok: true, records: [{ name: 'shop', text: billing, project: { v: 1, architecture: { on: true, rev: 1, text: CACHE } } }] });
  assert.deepStrictEqual(readFiles([{ name: 'shop.arch', text: CACHE }], { parse }), { ok: false, reason: 'arch-alone' });
  assert.deepStrictEqual(readFiles([{ name: 'a.dsl', text: billing }, { name: 'b.arch', text: CACHE }], { parse }), { ok: false, reason: 'unpaired' });
  assert.deepStrictEqual(readFiles([{ name: 'a.dsl', text: 'x'.repeat(1024 * 1024 + 1) }], { parse }), { ok: false, reason: 'too-large' });
  assert.deepStrictEqual(readFiles([{ name: 'a.txt', text: '' }], { parse }), { ok: false, reason: 'unreadable' });
  assert.deepStrictEqual(readFiles([{ name: 'a.json', text: '{' }], { parse }), { ok: false, reason: 'unreadable' });
});

test('FR-036: archline\'s exported JSON opens as a project through decodeDocument', () => {
  const read = readFiles([{ name: 'billing.json', text: archlineDoc() }], { parse });
  assert.equal(read.ok, true);
  assert.deepStrictEqual(read.records[0].project.architecture.positions, { [OVERDUE]: { x: 640, y: 220 } });
  const refused = readFiles([{ name: 'x.json', text: JSON.stringify({ version: 3 }) }], { parse });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'archline-refused');
});

test('US3.1, US3.2: the offer, then a project with every part, and archline.document unchanged', () => {
  const { storage, store } = setup();
  const raw = archlineDoc();
  storage.setItem('archline.document', raw);
  assert.deepStrictEqual(archlineOffer(store, { parse }), { name: 'BillingPlatform', fingerprint: fnv1a(raw) });
  const r = bringIn(store, { parse });
  assert.equal(r.ok, true);
  assert.equal(r.added, false);
  const a = r.record.project.architecture;
  assert.deepStrictEqual(a, { on: true, rev: 1, text: CACHE, positions: { [OVERDUE]: { x: 640, y: 220 } }, timeline: [] });
  assert.equal(r.record.text, billing);
  assert.equal(storage.getItem('archline.document'), raw);
});

test('US3.3 and FR-040: the same text without Architecture gets it added; practice never; most recent wins; hidden counts', () => {
  const { storage, store } = setup();
  storage.setItem('archline.document', archlineDoc());
  const older = store.create({ text: billing }).record;
  const newer = store.create({ text: billing.replace(/\n/g, '\r\n') }).record;
  const done = store.create({ text: billing }).record;
  storage.setItem(`eventline.app.v1.model.${done.id}`, JSON.stringify({ ...done, practice: { status: 'finished' } }));
  const r = bringIn(store, { parse });
  assert.equal(r.added, true);
  assert.equal(r.record.id, newer.id);
  assert.equal(store.get(older.id).project, undefined);
  assert.equal(store.records().length, 3);
  const hidden = store.write(store.get(older.id), hide(turnOn(store.get(older.id)))).record;
  storage.setItem('archline.document', archlineDoc(billing, DEFAULT_ARCH));
  const again = bringIn(store, { parse });
  assert.equal(again.added, false);
  assert.notEqual(again.record.id, hidden.id);
});

test('US3.4: the same name with a different text is a separate project', () => {
  const { storage, store } = setup();
  storage.setItem('archline.document', archlineDoc());
  store.create({ text: billing + '\n// different' });
  assert.equal(bringIn(store, { parse }).added, false);
  assert.equal(store.records().length, 2);
});

test('US3.5: once brought in the offer is gone; a change in archline brings it back', () => {
  const { storage, store } = setup();
  storage.setItem('archline.document', archlineDoc());
  bringIn(store, { parse });
  assert.equal(archlineOffer(store, { parse }), null);
  storage.setItem('archline.document', archlineDoc(billing, DEFAULT_ARCH));
  assert.notEqual(archlineOffer(store, { parse }), null);
});

test('an untouched baseline or no document is not offered', () => {
  const { storage, store } = setup();
  assert.equal(archlineOffer(store, { parse }), null);
  storage.setItem('archline.document', archlineDoc(null, DEFAULT_ARCH));
  assert.equal(archlineOffer(store, { parse }), null);
});

test('US3.6: a document archline cannot open is refused with the reason, nothing is created, and its text is returned', () => {
  const { storage, store } = setup();
  const raw = JSON.stringify({ version: 6, arch: '', source: null, positions: {}, history: [{ id: 'x' }] });
  storage.setItem('archline.document', raw);
  assert.notEqual(archlineOffer(store, { parse }), null);
  const r = bringIn(store, { parse });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'archline-refused');
  assert.match(r.message, /version/);
  assert.equal(r.text, raw);
  assert.equal(store.records().length, 0);
});

test('a document that opens in archline but fails the gate is brought in with the error shown', () => {
  const { storage, store } = setup();
  storage.setItem('archline.document', archlineDoc(billing, `${DEFAULT_ARCH}C: InvoiceStatus (10 rps)\n`));
  const r = bringIn(store, { parse });
  assert.equal(r.ok, true);
  assert.equal(r.architecture.ok, false);
  assert.match(r.architecture.diagnostics.find((d) => d.severity === 'error').message, /InvoiceStatus is a read model/);
});

test('FR-040: an untouched default Architecture counts as none and wins over a project without one; a changed one counts', () => {
  const { storage, store } = setup();
  storage.setItem('archline.document', archlineDoc());
  const plain = store.create({ text: billing }).record;
  const fresh = store.create({ text: billing }).record;
  const on = store.write(fresh, turnOn(fresh)).record;
  store.write(plain, { ...plain, name: 'touched last' });
  const r = bringIn(store, { parse });
  assert.equal(r.added, true);
  assert.equal(r.record.id, on.id);
  assert.equal(r.record.project.architecture.text, CACHE);
  const changed = store.create({ text: billing + '\n// c' }).record;
  const moved = store.write(changed, { ...turnOn(changed), project: { v: 1, architecture: { on: true, rev: 1, text: DEFAULT_ARCH, positions: { a: { x: 1, y: 1 } } } } }).record;
  storage.setItem('archline.document', archlineDoc(billing + '\n// c', DEFAULT_ARCH));
  const again = bringIn(store, { parse });
  assert.equal(again.added, false);
  assert.notEqual(again.record.id, moved.id);
});
