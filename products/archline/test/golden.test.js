import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scenarios } from './support/scenarios.js';
import { normalizeView, normalizeDocument } from './support/normalize.js';
import { api, view } from './support/new-api.js';

const record = () => Object.fromEntries(Object.entries(scenarios(api)).map(([k, doc]) => [k, { document: normalizeDocument(doc), view: normalizeView(view(doc)) }]));
const golden = JSON.parse(fs.readFileSync(new URL('./golden/behavior.json', import.meta.url), 'utf8'));
const docs = scenarios(api);
const actual = record();

if (process.env.UPDATE_GOLDEN) fs.writeFileSync(new URL('./golden/behavior.json', import.meta.url), JSON.stringify(actual, null, 2) + '\n');

test('golden scenario set is complete', () => {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(golden).sort());
});
test('recording twice gives identical recordings', () => {
  assert.deepEqual(record(), actual);
});
for (const [name, rec] of Object.entries(actual)) {
  test(`golden: ${name}`, () => assert.deepEqual(rec, golden[name]));
}

// Constitution VI: every component traces to its style, the draft, a draft microservice, a grouping line or a requirement.
test('every node traces to what caused it', () => {
  for (const [name, doc] of Object.entries(docs)) {
    const v = view(doc);
    const base = new Set(view({ ...doc, draft: null, requirements: [] }).nodes.map((n) => n.id));
    const added = new Set(v.timeline.flatMap((t) => t.changes.nodesAdded));
    const services = (doc.draft?.services || []).map((s) => s.key);
    const untraced = v.nodes.filter((n) => !base.has(n.id) && !(n.sourceRefs || []).length && !added.has(n.label)
      && !services.some((k) => n.id === k || n.id.startsWith(`${k}/`)) && !n.id.startsWith('og:'));
    assert.deepEqual(untraced.map((n) => n.id), [], name);
  }
});
