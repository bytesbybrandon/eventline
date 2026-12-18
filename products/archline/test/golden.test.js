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

// Constitution VI and spec 002 Conventions: every component traces to the model, a .arch line or a requirement, or is
// on the allowed list (baseline, style infrastructure, requirement infrastructure).
const ALLOWED = new Set(['client', 'api', 'store', 'bus', 'outbox-relay', 'lb', 'cache', 'read-replica', 'db-replica', 'queue', 'burst-consumer', 'autoscaling', 'health']);
test('every node traces to what caused it', () => {
  for (const [name, doc] of Object.entries(docs)) {
    const v = view(doc);
    const services = (doc.draft?.services || []).map((s) => s.key);
    const untraced = v.nodes.filter((n) => !ALLOWED.has(n.role) && !(n.sourceRefs || []).length
      && n.id !== 'b:svc-core' && !services.includes(n.id) && !n.id.startsWith('og:'));
    assert.deepEqual(untraced.map((n) => n.id), [], name);
  }
});

// SC-002: no repeated names in labels or traces, and no invoke arrows.
test('no repeated names and no invoke arrows in any recording', () => {
  for (const [name, doc] of Object.entries(docs)) {
    const v = view(doc);
    for (const e of v.edges) { const parts = e.label.split(', '); assert.equal(new Set(parts).size, parts.length, `${name}: ${e.label}`); }
    assert.deepEqual(v.edges.filter((e) => e.label === 'invoke'), [], name);
    for (const c of v.nodes.filter((n) => n.role === 'cache')) {
      const fills = v.edges.filter((e) => e.from === c.id && e.label === 'miss/fill' && ['store', 'read-replica'].includes(v.nodes.find((n) => n.id === e.to)?.role));
      assert(fills.length <= 1, `${name}: ${c.label} has ${fills.length} backing sources`);
    }
    for (const n of v.nodes) assert.equal(new Set(n.sourceRefs).size, n.sourceRefs.length, `${name}: ${n.label}`);
  }
});

// SC-003: in microservices nothing consumes from another service's store, and no event is in two stores.
test('microservices own their data in every recording', () => {
  for (const [name, doc] of Object.entries(docs)) {
    const v = view(doc);
    if (v.topology !== 'microservices') continue;
    const storeIds = new Set(v.nodes.filter((n) => n.role === 'store').map((n) => n.id));
    for (const n of v.nodes.filter((x) => ['worker', 'automation', 'read-model'].includes(x.role))) {
      for (const e of v.edges.filter((x) => x.to === n.id && storeIds.has(x.from))) {
        const store = v.nodes.find((s) => s.id === e.from);
        if (n.role === 'read-model') {
          const owner = v.edges.find((x) => x.to === n.id && ((x.label === 'query' && v.nodes.find((s) => s.id === x.from)?.role === 'microservice') || (x.label === 'miss/fill' && v.nodes.find((s) => s.id === x.from)?.role === 'cache')));
          const ownerId = owner && (v.nodes.find((s) => s.id === owner.from).role === 'cache' ? v.edges.find((x) => x.to === owner.from && x.label === 'query')?.from : owner.from);
          assert(store.owners.includes(ownerId), `${name}: ${n.label} projects from ${store.label}`);
        } else assert.fail(`${name}: ${n.label} consumes from ${store.label}`);
      }
    }
    const seen = new Map();
    for (const s of v.nodes.filter((x) => x.role === 'store')) for (const r of s.sourceRefs) { assert(!seen.has(r), `${name}: ${r} in ${seen.get(r)} and ${s.label}`); seen.set(r, s.label); }
  }
});
