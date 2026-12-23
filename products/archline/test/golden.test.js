// SC-002 and SC-003 (spec 009): archline's recording of spec Appendix C is pinned in golden/archline.json, and differs from
// the scenarios field of Dyad's at e073b39 only in the scenarios DIFFERENCES lists, each with its Appendix B items.
// The recording is compared as JSON text, so key order counts. Re-record archline's with UPDATE_GOLDEN=1, and the
// reference with scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { engine, parse, fixture } from './support/dyad-engine.js';
import { dyadApi } from './support/new-api.js';
import { scenarios } from './support/scenarios.js';
import { record } from './support/normalize.js';
import { view } from './support/archline.js';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`./golden/${name}.json`, import.meta.url), 'utf8').replace(/\r\n/g, '\n'));
const recordOnce = () => record(engine, scenarios(dyadApi(engine, parse), fixture));
const text = (x) => JSON.stringify(x, null, 2);
if (process.env.UPDATE_GOLDEN) fs.writeFileSync(new URL('./golden/archline.json', import.meta.url), text(recordOnce()) + '\n');
const reference = read('dyad-e073b39').scenarios;
const pinned = read('archline');

// Each scenario whose recording differs from Dyad's, with the Appendix B items that explain it.
const DIFFERENCES = {
  'import.twitter-pure.request-response-state.micro': ['B4'],
  'import.payment-webhook.request-response-state.micro': ['B4'],
  'import.rate-limiter.request-response-state.micro': ['B4'],
  'import.contexts.request-response-state.micro': ['B4'],
  'import.keywords.request-response-state.micro': ['B4'],
  'load.burst': ['B5'],
  'flow.dead-letter': ['B7'],
  'commands.all': ['B4', 'B7'],
};

test('the recording equals golden/archline.json byte for byte', () => {
  const actual = recordOnce();
  assert.deepEqual(Object.keys(actual), Object.keys(pinned), 'scenario set');
  for (const name of Object.keys(pinned)) assert.equal(text(actual[name]), text(pinned[name]), name);
  assert.equal(text(actual), text(pinned));
});

test('the recording differs from Dyad at e073b39 only in the scenarios Appendix B explains', () => {
  assert.deepEqual(Object.keys(pinned), Object.keys(reference), 'scenario set');
  const differing = Object.keys(reference).filter((name) => text(pinned[name]) !== text(reference[name]));
  assert.deepEqual(differing, Object.keys(DIFFERENCES));
});

test('recording twice gives identical recordings', () => {
  assert.equal(text(recordOnce()), text(recordOnce()));
});

const docs = Object.entries(scenarios(dyadApi(engine, parse), fixture)).filter(([, d]) => !d.failed);

// Constitution VI: every component traces to the model or a .arch line, or is infrastructure a style or a .arch line
// adds (spec 002 Conventions; Dyad's queue workers, read store replicas, tenant catalog and dead-letter queue included).
const INFRASTRUCTURE = new Set(['client', 'api', 'store', 'bus', 'outbox-relay', 'lb', 'cache', 'read-replica', 'db-replica', 'queue', 'burst-consumer', 'autoscaling', 'health', 'burst-worker', 'read-store-replica', 'tenant-catalog', 'dead-letter']);
test('every node traces to what caused it', () => {
  for (const [name, doc] of docs) {
    const services = (doc.draft?.services || []).map((s) => s.key);
    const untraced = view(doc).nodes.filter((n) => !INFRASTRUCTURE.has(n.role) && !(n.sourceRefs || []).length
      && n.id !== 'b:svc-core' && !services.includes(n.id) && !n.id.startsWith('og:'));
    assert.deepEqual(untraced.map((n) => n.id), [], name);
  }
});

// Spec 002 SC-003, where a bus exists (plan.md open question 1, decided 2026-12-23): nothing consumes from another
// service's store. Request-response split topologies keep Dyad's drawing, where the recording service calls the worker.
test('split designs with a bus own their data in every recording', () => {
  for (const [name, doc] of docs) {
    const v = view(doc);
    if (v.topology === 'monolith' || !v.nodes.some((n) => n.role === 'bus')) continue;
    const storeIds = new Set(v.nodes.filter((n) => n.role === 'store').map((n) => n.id));
    for (const n of v.nodes.filter((x) => ['worker', 'automation', 'read-model'].includes(x.role))) {
      for (const e of v.edges.filter((x) => x.to === n.id && storeIds.has(x.from))) {
        const store = v.nodes.find((s) => s.id === e.from);
        if (n.role !== 'read-model') assert.fail(`${name}: ${n.label} consumes from ${store.label}`);
        // The owner queries the read model, or the cache the read model fills (spec 004).
        const direct = v.edges.find((x) => x.to === n.id && x.label === 'query' && v.nodes.find((s) => s.id === x.from)?.role === 'microservice');
        const fill = v.edges.find((x) => x.from === n.id && x.label.startsWith('fill'));
        const ownerId = direct ? direct.from : fill && v.edges.find((x) => x.to === fill.to && x.label === 'query')?.from;
        assert(store.owners.includes(ownerId), `${name}: ${n.label} projects from ${store.label}`);
      }
    }
  }
});

// Spec 002 F4, F5 and F7: Dyad repeats names in some labels and draws invoke arrows, so this waits for B6.
test('no repeated names and no invoke arrows in any recording', { todo: 'phase 3: B6, F4, F5 and F7' }, () => {
  for (const [name, doc] of docs) {
    const v = view(doc);
    for (const e of v.edges) { const parts = e.label.split(', '); assert.equal(new Set(parts).size, parts.length, `${name}: ${e.label}`); }
    assert.deepEqual(v.edges.filter((e) => e.label === 'invoke').map((e) => e.id), [], name);
    for (const n of v.nodes) assert.equal(new Set(n.sourceRefs).size, n.sourceRefs.length, `${name}: ${n.label}`);
  }
});

// Spec 004: a cache has no edges of its own.
test('no cache has edges of its own in any recording', () => {
  for (const [name, doc] of docs) {
    const v = view(doc);
    for (const c of v.nodes.filter((n) => n.role === 'cache' || n.role === 'read-cache')) assert.deepEqual(v.edges.filter((e) => e.from === c.id).map((e) => e.label), [], `${name}: ${c.label}`);
  }
});
