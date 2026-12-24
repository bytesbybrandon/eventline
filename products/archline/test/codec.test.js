// The document codec (spec 007, #240, #246 and #248, format 7 of spec 009): facts only, the timeline among them. The model
// is saved as its eventline text and translated again on opening, with the parser passed in (spec 009 B10, #229).
import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeDocument, decodeDocument, encodeShare, decodeShare } from '../src/adapters/document-codec.js';
import { initialState, DOC_VERSION } from '../src/domain/decider.js';
import { MODULES } from '../src/domain/arch/extension.js';
import { engine, parse, fixture } from './support/dyad-engine.js';
import { dyadApi } from './support/new-api.js';
import { scenarios } from './support/scenarios.js';
import { recordingOf } from './support/normalize.js';
import { api, dsl } from './support/archline.js';

const sample = () => api.setZones(api.group(api.importInto(api.setTopology(api.baseline(), 'microservices'), dsl('contexts.dsl'), 'café ✓'), 'Commerce', ['Orders', 'Payments'], 'store'), 3);
const recording = (doc) => recordingOf(engine, doc);

test('the format is version 7', () => assert.equal(DOC_VERSION, 7));

test('a saved document holds only facts: the text, the model\'s source, positions and the timeline', () => {
  const saved = JSON.parse(encodeDocument(sample()));
  assert.deepEqual(Object.keys(saved), ['version', 'arch', 'source', 'positions', 'history']);
  assert.deepEqual(Object.keys(saved.source), ['kind', 'name', 'text']);
  assert.equal(saved.source.text, dsl('contexts.dsl'));
});

test('B10: opening translates the source again, to the draft it was saved with', () => {
  const doc = sample();
  assert.deepEqual(decodeDocument(encodeDocument(doc), { parse }).value.draft, doc.draft);
});

test('B10: a share link holding only the text, the source and no positions or timeline of note opens', () => {
  const text = JSON.stringify({ version: DOC_VERSION, arch: 'arch 1\n\nstyle eda event-sourced microservices\n', source: { kind: 'eventline', name: 'shop', text: dsl('contexts.dsl') }, positions: {} });
  const r = decodeShare(btoa(text), { parse });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.draft.services.map((s) => s.label), ['Orders', 'Payments', 'Shipping']);
  assert.equal(r.value.topology, 'microservices');
});

test('B10: a source that no longer parses is document-invalid, with eventline\'s reason', () => {
  const r = decodeDocument(JSON.stringify({ ...JSON.parse(encodeDocument(sample())), source: { kind: 'eventline', name: 'x', text: 'actor {' } }), { parse });
  assert.equal(r.error.kind, 'BusinessError');
  assert.equal(r.error.code, 'document-invalid');
  assert.match(r.error.message, /^the eventline model no longer translates: /);
});

test('B10: a document with a model and no parser is a ServiceError; one without a model needs none', () => {
  const r = decodeDocument(encodeDocument(sample()));
  assert.equal(r.error.kind, 'ServiceError');
  assert.equal(r.error.code, 'parser-unavailable');
  assert.equal(decodeDocument(encodeDocument(initialState())).ok, true);
});

// SC-007: every scenario round-trips to the same recording.
test('every scenario reopens as the same recording, from a file and from a share link, including non-ASCII', () => {
  const docs = scenarios(dyadApi(engine, parse), fixture);
  for (const [name, doc] of Object.entries(docs)) {
    if (doc.failed) continue;
    assert.deepEqual(recording(decodeDocument(encodeDocument(doc), { parse }).value), recording(doc), name);
  }
  const doc = sample();
  assert.deepEqual(recording(decodeShare(encodeShare(doc), { parse }).value), recording(doc));
});

test('opening a document parses its architecture text once', (t) => {
  const encoded = encodeDocument(sample());
  const checks = MODULES[0].checks;
  const original = checks[0];
  let parses = 0;
  checks[0] = (...a) => { parses++; return original(...a); };
  t.after(() => { checks[0] = original; });
  assert.equal(decodeDocument(encoded, { parse }).ok, true);
  assert.equal(parses, 1);
});

test('documents of any other version are refused, Dyad\'s 4 and archline\'s 6 included, and nothing is upgraded', () => {
  for (const version of [1, 2, 3, 4, 5, 6, 8, undefined]) {
    const r = decodeDocument(JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), version }));
    assert.equal(r.error.code, 'document-version-unsupported', String(version));
  }
});

test('a share link without its timeline opens with an empty one, and a long timeline keeps its last 100 entries', () => {
  const { history, ...rest } = JSON.parse(encodeDocument(sample()));
  assert.deepEqual(decodeDocument(JSON.stringify(rest), { parse }).value.history, []);
  const many = Array.from({ length: 105 }, (_, i) => ({ ...history[0], id: `e${i}` }));
  assert.deepEqual(decodeDocument(JSON.stringify({ ...rest, history: many }), { parse }).value.history.map((e) => e.id), many.slice(-100).map((e) => e.id));
});

test('issue 240: every rejection of the decoder keeps its code and message', () => {
  const base = JSON.parse(encodeDocument(initialState()));
  const doc = (over) => JSON.stringify({ ...base, ...over });
  const cases = [
    ['{nope', 'document-unreadable', /^not JSON: /],
    ['null', 'document-unreadable', 'expected a JSON object'],
    ['3', 'document-unreadable', 'expected a JSON object'],
    ['[]', 'document-unreadable', 'expected a JSON object'],
    [doc({ version: 6 }), 'document-version-unsupported', 'archline document version 6 is not supported; expected 7'],
    [doc({ version: undefined }), 'document-version-unsupported', 'archline document version none is not supported; expected 7'],
    [doc({ mode: 'eda' }), 'document-invalid', 'document has an unknown field: mode'],
    [doc({ requirements: [] }), 'document-invalid', 'document has an unknown field: requirements'],
    [doc({ arch: 1 }), 'document-invalid', 'document is missing its architecture text or positions'],
    [doc({ positions: null }), 'document-invalid', 'document is missing its architecture text or positions'],
    [doc({ positions: 'x' }), 'document-invalid', 'document is missing its architecture text or positions'],
    [doc({ draft: null }), 'document-invalid', 'document has an unknown field: draft'],
    [doc({ source: { text: 5 } }), 'document-invalid', 'the model source text must be a string'],
    [doc({ source: 'x' }), 'document-invalid', 'the model source text must be a string'],
    [doc({ arch: 'arch 2' }), 'document-invalid', "the architecture text has an error on line 1: This archline text version isn't supported; write arch 1"],
    [doc({ history: {} }), 'document-invalid', 'document has an invalid timeline entry'],
    [doc({ history: [{ id: 'e1' }] }), 'document-invalid', 'document has an invalid timeline entry'],
  ];
  for (const [text, code, message] of cases) {
    const r = decodeDocument(text, { parse });
    assert.equal(r.error?.kind, 'BusinessError', text);
    assert.equal(r.error.code, code, text);
    if (typeof message === 'string') assert.equal(r.error.message, message, text);
    else assert.match(r.error.message, message, text);
  }
});

test('issue 240: a document saved without a model opens with no draft', () => {
  const r = decodeDocument(encodeDocument(initialState()));
  assert.equal(r.ok, true);
  assert.equal(r.value.draft, null);
});

test('spec 006 US3: a share link that is not base64 stays document-unreadable, share link is damaged', () => {
  const r = decodeShare('%%%');
  assert.equal(r.error.code, 'document-unreadable');
  assert.match(r.error.message, /^share link is damaged/);
});

test('spec 006 US3: a share link holding a bad document gets the document\'s own rejection', () => {
  const text = JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), mode: 'eda' });
  assert.equal(decodeShare(btoa(text)).error.message, decodeDocument(text).error.message);
});
