import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeDocument, decodeDocument, encodeShare, decodeShare } from '../src/adapters/document-codec.js';
import { initialState, DOC_VERSION } from '../src/domain/decider.js';
import { normalizeView, normalizeDocument } from './support/normalize.js';
import { api, view } from './support/new-api.js';
import { dsl } from './support/scenarios.js';

const sample = () => api.apply(api.group(api.importInto(api.setTopology(api.baseline(), 'microservices'), dsl('contexts.dsl'), 'café ✓'), 'Commerce', ['Orders', 'Payments'], 'store'), 'users', { from_rps: 20, to_rps: 800 });
const recording = (doc) => ({ document: normalizeDocument(doc), view: normalizeView(view(doc)) });

test('the format is version 6', () => assert.equal(DOC_VERSION, 6));

test('a saved document holds only facts', () => {
  assert.deepEqual(Object.keys(JSON.parse(encodeDocument(sample()))).sort(), ['arch', 'draft', 'positions', 'requirements', 'version']);
});

test('a current document reopens as the same recording, from a file and from a share link, including non-ASCII', () => {
  const doc = sample();
  assert.deepEqual(recording(decodeDocument(encodeDocument(doc)).value), recording(doc));
  assert.deepEqual(recording(decodeShare(encodeShare(doc)).value), recording(doc));
});

test('documents of any other version are refused, and nothing is upgraded', () => {
  for (const version of [1, 2, 3, 4, 5, 7, undefined]) {
    const r = decodeDocument(JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), version }));
    assert.equal(r.error.code, 'document-version-unsupported', String(version));
  }
});

test('text that is not a document is document-unreadable', () => {
  assert.equal(decodeDocument('{nope').error.code, 'document-unreadable');
  assert.equal(decodeDocument('[]').error.code, 'document-unreadable');
  assert.equal(decodeShare('%%%').error.code, 'document-unreadable');
});

test('a derived field in a saved document is document-invalid', () => {
  const r = decodeDocument(JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), mode: 'eda' }));
  assert.equal(r.error.code, 'document-invalid');
});

test('broken .arch text is document-invalid and names its line', () => {
  const r = decodeDocument(JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), arch: 'arch 1\nuses style, deploy\nstyle mesh\n' }));
  assert.equal(r.error.code, 'document-invalid');
  assert.match(r.error.message, /line 3/);
});

test('an invalid requirement or an undrawable draft is document-invalid', () => {
  const base = JSON.parse(encodeDocument(initialState()));
  assert.equal(decodeDocument(JSON.stringify({ ...base, requirements: [{ name: 'architecture-users-grown', params: { to_rps: -1 } }] })).error.code, 'document-invalid');
  assert.equal(decodeDocument(JSON.stringify({ ...base, draft: { source: {}, nodes: 'x' } })).error.code, 'document-invalid');
});
