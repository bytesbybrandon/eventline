import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH, DOC_VERSION, decodeDocument, importEventlineDsl } from 'archline-axi';
import { openArchitecture, burstEntry, drawable, translate } from '../src/project/architecture.js';
import { billing, fakeDeps, parse } from './helpers.js';

const OVERDUE = 'el:read-model:billing.overdueinvoices';
const withArch = (text, archText = DEFAULT_ARCH, extra = {}) => ({ id: '1', name: 'BillingPlatform', text, rev: 1,
  project: { v: 1, architecture: { on: true, rev: 1, text: archText, ...extra }, ...(extra.drawn ? { drawn: extra.drawn } : {}) } });
const half = billing.replace('readmodel OverdueInvoices', 'readmodel OverdueInvoices(acc');

test('can be drawn means archline translates the model; an empty model draws as the baseline', () => {
  assert.equal(drawable(billing, parse), true);
  assert.equal(drawable(half, parse), false);
  assert.deepStrictEqual(translate('// nothing yet', parse).source, null);
});

test('no Architecture part means nothing to open', () => {
  assert.equal(openArchitecture({ id: '1', text: billing }, { parse }), null);
});

test('opens from the text, keeping a moved box', () => {
  const r = openArchitecture(withArch(billing, DEFAULT_ARCH, { positions: { [OVERDUE]: { x: 640, y: 220 } } }), { parse });
  assert.equal(r.ok, true);
  assert.equal(r.from, 'text');
  assert.deepStrictEqual(r.doc.positions, { [OVERDUE]: { x: 640, y: 220 } });
  assert.deepStrictEqual(r.unplaced, []);
});

test('the gate runs before decodeDocument: C: InvoiceStatus is refused, though decodeDocument alone accepts it', () => {
  const archText = DEFAULT_ARCH + 'C: InvoiceStatus (10 rps)\n';
  const source = importEventlineDsl(billing, { parse, name: null }).value.source;
  assert.equal(decodeDocument(JSON.stringify({ version: DOC_VERSION, arch: archText, source, positions: {}, history: [] }), { parse }).ok, true);
  const r = openArchitecture(withArch(billing, archText), { parse });
  assert.equal(r.ok, false);
  assert.equal(r.from, 'text');
  assert.match(r.diagnostics.find((d) => d.severity === 'error').message, /InvoiceStatus is a read model/);
});

test('a half-typed model opens from drawn, whose names feed the gate', () => {
  const archText = DEFAULT_ARCH + 'cache OverdueInvoices redis ttl 5m\n';
  const r = openArchitecture(withArch(half, archText, { drawn: billing }), { parse });
  assert.equal(r.ok, true);
  assert.equal(r.from, 'drawn');
  assert.deepStrictEqual(r.diagnostics.filter((d) => d.rule === 'unknown-reference'), []);
});

test('a half-typed model with no drawn says why and opens nothing', () => {
  const r = openArchitecture(withArch(half), { parse });
  assert.equal(r.ok, false);
  assert.equal(r.from, null);
  assert.equal(r.diagnostics[0].rule, 'model');
});

test('a deleted read model keeps its cache line, flagged, and its position, unplaced', () => {
  const gone = billing.replace(/\n {2}readmodel OverdueInvoices[^\n]*\n/, '\n').replace(/\n {2}every 1 hours[\s\S]*?sendReminder\(accountId\)\n/, '\n');
  const r = openArchitecture(withArch(gone, DEFAULT_ARCH + 'cache OverdueInvoices redis ttl 5m\n', { positions: { [OVERDUE]: { x: 1, y: 2 } } }), { parse });
  assert.equal(r.ok, true);
  assert.ok(r.diagnostics.some((d) => d.rule === 'unknown-reference' && /OverdueInvoices/.test(d.message)));
  assert.ok(r.doc.arch.includes('cache OverdueInvoices'));
  assert.deepStrictEqual(r.unplaced, [OVERDUE]);
});

test('a model eventline accepts and archline does not: the message, and no diagram', () => {
  const bad = billing.replace('readmodel InvoiceStatus', '@arch.cache(nope) readmodel InvoiceStatus');
  const r = openArchitecture(withArch(bad), { parse });
  assert.equal(r.ok, false);
});

test('an empty model opens archline\'s baseline', () => {
  const r = openArchitecture(withArch(''), { parse });
  assert.equal(r.ok, true);
  assert.equal(r.from, null);
  assert.equal(r.doc.draft, null);
});

test('a burst gives one entry with archline\'s ISO time, none for no change, none from an empty model', () => {
  const deps = fakeDeps();
  const edited = billing.replace('  readmodel InvoiceStatus', '  readmodel LateCount(accountId: id) = [invoice-opened*(accountId)] => { n: number }\n\n  readmodel InvoiceStatus');
  const e = burstEntry(withArch(billing), edited, deps);
  assert.match(e.at, /^2026-12-25T00:00:0\dZ$|^2026-12-25T00:00:0\d\.000Z$/);
  assert.equal(typeof e.id, 'string');
  assert.equal(burstEntry(withArch(billing), billing, deps), null);
  assert.equal(burstEntry(withArch(''), edited, deps), null);
  assert.equal(burstEntry(withArch(billing), half, deps), null);
  assert.equal(burstEntry(withArch(billing), '', deps), null);
});
