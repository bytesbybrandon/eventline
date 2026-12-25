import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARCH, encodeShare, decodeDocument, importEventlineDsl, DOC_VERSION } from 'archline-axi';
import { createProjectStore, shareLink, projectLink, readLink, turnOn, hide } from '../src/index.js';
import { billing, eventlineSession, fakeDeps, fakeStorage, parse } from './helpers.js';

const OVERDUE = 'el:read-model:billing.overdueinvoices';
const base = { id: 'x', name: 'BillingPlatform', text: billing, rev: 3 };
const withArch = (r) => ({ ...turnOn(r), project: { v: 1, drawn: 'old', architecture: { on: true, rev: 2, text: DEFAULT_ARCH + 'cache OverdueInvoices redis ttl 5m\n', positions: { [OVERDUE]: { x: 640, y: 220 } }, timeline: [{ id: 't' }] } } });

test('US5.1: a Model-only project is shared as #play=, which eventline\'s app reads', () => {
  const link = shareLink(base, { parse });
  assert.equal(link.ok, true);
  assert.match(link.hash, /^#play=[A-Za-z0-9_-]+$/);
  const read = eventlineSession().parseAddress(link.hash, eventlineSession().decodePlayText);
  assert.equal(read.type, 'play');
  assert.equal(read.text, billing);
  assert.deepStrictEqual(readLink(link.hash, { parse }), { kind: 'play', record: { name: 'BillingPlatform', text: billing } });
});

test('US4.5: a hidden aspect is not shared; FR-031: a long link is flagged', () => {
  const hidden = hide(withArch(base));
  const link = shareLink(hidden, { parse });
  assert.match(link.hash, /^#play=/);
  assert.equal(link.long, false);
  const big = { ...base, text: billing + `\n// ${'x'.repeat(6000)}` };
  assert.equal(shareLink(big, { parse }).long, true);
});

test('an empty Model-only project gets no link', () => {
  assert.deepStrictEqual(shareLink({ ...base, text: '// nothing\n' }, { parse }), { ok: false, reason: 'empty' });
});

test('US5.2 and FR-028: #share= carries name, model, the Architecture text and positions, and no timeline', () => {
  const link = shareLink(withArch(base), { parse });
  assert.match(link.hash, /^#share=[A-Za-z0-9_-]+$/);
  const read = readLink(link.hash, { parse });
  assert.equal(read.kind, 'share');
  assert.deepStrictEqual(read.record, {
    name: 'BillingPlatform', text: billing,
    project: { v: 1, architecture: { on: true, rev: 1, text: DEFAULT_ARCH + 'cache OverdueInvoices redis ttl 5m\n', positions: { [OVERDUE]: { x: 640, y: 220 } } } },
  });
});

test('US5.3 and FR-030: opening a link saves nothing; the saved project is found when every shared part is the same', () => {
  const storage = fakeStorage();
  const store = createProjectStore(storage, fakeDeps());
  const r = store.create({ text: billing.replace(/\n/g, '\r\n') }).record;
  const keys = storage.length;
  const read = readLink(shareLink(base, { parse }).hash, { parse });
  assert.equal(storage.length, keys);
  assert.equal(store.findSame(read.record).id, r.id);
  const shared = readLink(shareLink(withArch(base), { parse }).hash, { parse });
  assert.equal(store.findSame(shared.record), null);
});

test('#project= and eventline\'s #m=<id> address a saved project; view parameters are ignored', () => {
  assert.equal(projectLink('01900000-0000-7000-8000-000000000001'), '#project=01900000-0000-7000-8000-000000000001');
  assert.deepStrictEqual(readLink('#project=abc', { parse }), { kind: 'project', id: 'abc' });
  assert.deepStrictEqual(readLink('#m=01900000-0000-7000-8000-000000000001&d=board', { parse }), { kind: 'project', id: '01900000-0000-7000-8000-000000000001' });
  const play = shareLink(base, { parse }).hash;
  assert.deepStrictEqual(readLink(`${play}&d=board&n=x&links=1`, { parse }), readLink(play, { parse }));
});

test('US5.6 and FR-032: archline\'s #m=<document> opens as a project with its timeline', () => {
  const source = importEventlineDsl(billing, { parse, name: 'billing.dsl' }).value.source;
  const doc = decodeDocument(JSON.stringify({ version: DOC_VERSION, arch: DEFAULT_ARCH, source, positions: { [OVERDUE]: { x: 1, y: 2 } }, history: [] }), { parse }).value;
  const read = readLink(`#m=${encodeShare(doc)}`, { parse });
  assert.equal(read.kind, 'archline');
  assert.equal(read.record.name, 'BillingPlatform');
  assert.equal(read.record.text, billing);
  assert.deepStrictEqual(read.record.project.architecture, { on: true, rev: 1, text: DEFAULT_ARCH, positions: { [OVERDUE]: { x: 1, y: 2 } }, timeline: [] });
});

test('FR-037: links are checked field by field and refused above 1 MB', () => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  for (const bad of [{ v: 2, name: 'a', text: '' }, { v: 1, name: 1, text: '' }, { v: 1, name: 'a', text: '', architecture: { text: 3 } },
    { v: 1, name: 'a', text: '', architecture: { text: '', positions: { a: 'b' } } }]) {
    assert.equal(readLink(`#share=${enc(bad)}`, { parse }).kind, 'invalid', JSON.stringify(bad));
  }
  assert.equal(readLink('#share=!!', { parse }).kind, 'invalid');
  assert.equal(readLink('#play=!!', { parse }).kind, 'invalid');
  assert.equal(readLink('#m=bm90IGpzb24=', { parse }).kind, 'invalid');
  assert.deepStrictEqual(readLink(`#play=${'A'.repeat(1024 * 1024 + 1)}`, { parse }), { kind: 'invalid', reason: 'too-large' });
  assert.deepStrictEqual(readLink('', { parse }), { kind: 'none' });
  assert.deepStrictEqual(readLink('#board', { parse }), { kind: 'none' });
});
