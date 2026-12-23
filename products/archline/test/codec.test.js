import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { encodeDocument, decodeDocument, encodeShare, decodeShare } from '../src/adapters/document-codec.js';
import { initialState, DOC_VERSION } from '../src/domain/decider.js';
import { normalizeView, normalizeDocument } from './support/normalize.js';
import { api, view } from './support/new-api.js';
import { dsl } from './support/scenarios.js';
import { ARCH } from '../src/domain/arch/index.js';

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

// parseArch runs every rule of every active module once per call, so a rule's call count is the parse count.
test('opening a document parses its architecture text once', (t) => {
  const encoded = encodeDocument(sample());
  const rule = mock.method(ARCH.modules[0].rules[0], 'check');
  t.after(() => rule.mock.restore());
  assert.equal(decodeDocument(encoded).ok, true);
  assert.equal(rule.mock.callCount(), 1);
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

test('spec 006 US3: a non-object requirement is document-invalid, from a file and from a share link', () => {
  const text = JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), requirements: [null] });
  const direct = decodeDocument(text);
  assert.equal(direct.error?.code, 'document-invalid');
  assert.equal(direct.error.message, 'invalid requirement in document: expected an object, found null');
  const shared = decodeShare(btoa(text));
  assert.equal(shared.error?.code, 'document-invalid');
  assert.equal(shared.error.message, direct.error.message);
});

test('spec 006 US3: a share link that is not base64 stays document-unreadable, share link is damaged', () => {
  const r = decodeShare('%%%');
  assert.equal(r.error.code, 'document-unreadable');
  assert.match(r.error.message, /^share link is damaged/);
});

test('spec 006 US3: a draft project cannot draw stays document-invalid, cannot be drawn', () => {
  const base = JSON.parse(encodeDocument(initialState()));
  const r = decodeDocument(JSON.stringify({ ...base, draft: { source: {}, nodes: 'x' } }));
  assert.equal(r.error.kind, 'BusinessError');
  assert.match(r.error.message, /^document draft cannot be drawn/);
});

test('spec 006 FR-004: a requirement named after an Object.prototype member is document-invalid, not a bug', () => {
  for (const name of ['constructor', 'toString', '__proto__']) {
    const r = decodeDocument(JSON.stringify({ ...JSON.parse(encodeDocument(initialState())), requirements: [{ name }] }));
    assert.equal(r.error?.kind, 'BusinessError', name);
    assert.equal(r.error.message, `invalid requirement in document: ${name}`, name);
  }
});

test('issue 240: every rejection of the decoder keeps its code and message', () => {
  const base = JSON.parse(encodeDocument(initialState()));
  const doc = (over) => JSON.stringify({ ...base, ...over });
  const cases = [
    ['{nope', 'document-unreadable', /^not JSON: /],
    ['null', 'document-unreadable', 'expected a JSON object'],
    ['3', 'document-unreadable', 'expected a JSON object'],
    ['[]', 'document-unreadable', 'expected a JSON object'],
    [doc({ version: 5 }), 'document-version-unsupported', 'archline document version 5 is not supported; expected 6'],
    [doc({ version: undefined }), 'document-version-unsupported', 'archline document version none is not supported; expected 6'],
    [doc({ mode: 'eda' }), 'document-invalid', 'document has an unknown field: mode'],
    [doc({ arch: 1 }), 'document-invalid', 'document is missing its architecture text, requirements or positions'],
    [doc({ requirements: {} }), 'document-invalid', 'document is missing its architecture text, requirements or positions'],
    [doc({ positions: null }), 'document-invalid', 'document is missing its architecture text, requirements or positions'],
    [doc({ positions: 'x' }), 'document-invalid', 'document is missing its architecture text, requirements or positions'],
    [doc({ arch: 'arch 2' }), 'document-invalid', "the architecture text has an error on line 1: This archline text version isn't supported; write arch 1"],
    [doc({ draft: { source: { text: 5 } } }), 'document-invalid', 'the model source text must be a string'],
    [doc({ requirements: [7] }), 'document-invalid', 'invalid requirement in document: expected an object, found 7'],
    [doc({ requirements: [{ name: 'architecture-nothing' }] }), 'document-invalid', 'invalid requirement in document: architecture-nothing'],
    [doc({ requirements: [{ name: 'architecture-users-grown' }] }), 'document-invalid', 'invalid requirement in document: architecture-users-grown'],
    [doc({ draft: { source: {}, nodes: 'x' } }), 'document-invalid', /^document draft cannot be drawn: /],
  ];
  for (const [text, code, message] of cases) {
    const r = decodeDocument(text);
    assert.equal(r.error?.kind, 'BusinessError', text);
    assert.equal(r.error.code, code, text);
    if (typeof message === 'string') assert.equal(r.error.message, message, text);
    else assert.match(r.error.message, message, text);
  }
});

test('issue 240: a document without a draft field opens with no draft, and a valid requirement passes', () => {
  const { draft, ...rest } = JSON.parse(encodeDocument(initialState()));
  assert.equal(draft, null);
  const r = decodeDocument(JSON.stringify({ ...rest, requirements: [{ name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 } }] }));
  assert.equal(r.ok, true);
  assert.equal(r.value.draft, null);
  assert.equal(r.value.requirements.length, 1);
});
