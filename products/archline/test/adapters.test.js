import test from 'node:test';
import assert from 'node:assert/strict';
import { importEventlineDsl } from '../src/adapters/eventline.js';
import { decodeDocument, encodeShare, decodeShare } from '../src/adapters/document-codec.js';
import { uuidv7Ids } from '../src/adapters/ports.js';
import { createArchline } from '../src/features/archline.js';
import { project } from '../src/domain/projection.js';
import { parse, dsl } from './support/scenarios.js';

test('eventline import returns eventline-dsl-invalid for unparsable DSL', () => {
  const r = importEventlineDsl('this is not eventline (', { parse, name: 'bad' });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'eventline-dsl-invalid');
});

test('eventline import keeps trace refs from commands, events and policies', () => {
  const { draft, source } = importEventlineDsl(dsl('twitter-pure.dsl'), { parse, name: 'twitter' }).value;
  assert.equal(source.name, 'twitter');
  assert(draft.apiRefs.includes('postTweet'));
  assert(draft.storeRefs.includes('tweet-created'));
  assert(draft.nodes.some((n) => n.role === 'worker' && n.refs.includes('tweet-liked')));
});

// shortcut: the published eventline-axi 1.8.1 cannot parse `service`; this runs once archline pins eventline >= 1.16.
const svc = importEventlineDsl(dsl('service-worker.dsl'), { parse, name: 'svc' });
test('declared service merges with its same-name policy worker', { skip: svc.ok ? false : 'needs eventline-axi with service declarations' }, () => {
  const app = createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
  const v = project(app.importDraft(app.initialState(), svc.value).value);
  const s = v.nodes.filter((n) => n.label === 'UserCreator');
  assert.equal(s.length, 1);
  assert.equal(s[0].kind, 'service');
  assert(v.edges.some((e) => e.from === s[0].id || e.to === s[0].id));
  assert.equal(v.nodes.find((n) => n.label === 'User').kind, 'client');
});

test('documents round-trip through the share hash, including non-ASCII', () => {
  const draft = { source: { kind: 'eventline', name: 'café ✓' }, nodes: [], edges: [], groups: [], apiRefs: [], storeRefs: [] };
  const doc = { version: 2, mode: 'eda', draft, requirements: [], positions: {} };
  assert.deepEqual(decodeShare(encodeShare(doc)), { ok: true, value: doc });
});

test('document boundary rejects old versions, junk and invalid requirements', () => {
  assert.equal(decodeDocument('{nope').error.code, 'document-unreadable');
  assert.equal(decodeDocument(JSON.stringify({ version: 1, nodes: [] })).error.code, 'document-version-unsupported');
  const bad = { version: 2, mode: 'eda', draft: null, positions: {}, requirements: [{ name: 'architecture-users-grown', params: { to_rps: -1 } }] };
  assert.equal(decodeDocument(JSON.stringify(bad)).error.code, 'document-invalid');
  assert.equal(decodeShare('%%%').error.code, 'document-unreadable');
  const brokenDraft = { version: 2, mode: 'eda', draft: { source: {}, nodes: 'x' }, positions: {}, requirements: [] };
  assert.equal(decodeDocument(JSON.stringify(brokenDraft)).error.code, 'document-invalid');
});

test('uuidv7 ids are version 7, variant 10 and time ordered', async () => {
  const a = uuidv7Ids.next();
  await new Promise((r) => setTimeout(r, 2));
  const b = uuidv7Ids.next();
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert(a.slice(0, 13) < b.slice(0, 13));
});
