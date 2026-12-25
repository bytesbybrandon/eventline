// SC-002 and SC-003 (spec 009): archline's recording of spec Appendix C is pinned in golden/archline.json, and differs from
// the scenarios field of Dyad's at e073b39 only in the scenarios DIFFERENCES lists, each with its Appendix B items
// (spec 011's items prefixed 011-, spec 012's 012-).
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
  'baseline': ['B6'],
  'baseline.eda': ['B6'],
  'baseline.request-response': ['B6'],
  'style.eda.event-sourced.monolith': ['B6'],
  'style.eda.event-sourced.microservices': ['B1', 'B2', 'B6'],
  'style.eda.event-sourced.serverless': ['B1', 'B2', 'B6'],
  'style.eda.state.monolith': ['B6'],
  'style.eda.state.microservices': ['B6'],
  'style.eda.state.serverless': ['B6'],
  'style.request-response.event-sourced.monolith': ['B6'],
  'style.request-response.event-sourced.microservices': ['B6'],
  'style.request-response.event-sourced.serverless': ['B6'],
  'style.request-response.state.monolith': ['B6'],
  'style.request-response.state.microservices': ['B6'],
  'style.request-response.state.serverless': ['B6'],
  'import.twitter-pure.eda': ['B6', 'B8', 'B15'],
  'import.twitter-pure.micro': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'import.twitter-pure.eda-state.micro': ['B6', 'B13', 'B16', 'B8', 'B15'],
  'import.twitter-pure.request-response-state.micro': ['B4', 'B6', 'B12', 'B13', 'B8', 'B15'],
  'import.payment-webhook.eda': ['B6', 'B8', 'B15'],
  'import.payment-webhook.micro': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'import.payment-webhook.eda-state.micro': ['B6', 'B8', 'B15'],
  'import.payment-webhook.request-response-state.micro': ['B4', 'B6', 'B8', 'B15'],
  'import.rate-limiter.eda': ['B6', 'B8', 'B15'],
  'import.rate-limiter.micro': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'import.rate-limiter.eda-state.micro': ['B6', 'B13', 'B8', 'B15'],
  'import.rate-limiter.request-response-state.micro': ['B4', 'B6', 'B12', 'B13', 'B8', 'B15'],
  'import.contexts.eda': ['B6', 'B8', 'B15'],
  'import.contexts.micro': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'import.contexts.eda-state.micro': ['B6', 'B8', 'B15'],
  'import.contexts.request-response-state.micro': ['B4', 'B6', 'B8', 'B15'],
  'import.service-worker.eda': ['B6', 'B8', 'B15'],
  'import.service-worker.micro': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'import.service-worker.eda-state.micro': ['B6', 'B8', 'B15'],
  'import.service-worker.request-response-state.micro': ['B6', 'B8', 'B15'],
  'import.keywords.eda': ['B6', 'B8', 'B15'],
  'import.keywords.micro': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'import.keywords.eda-state.micro': ['B6', 'B8', 'B15'],
  'import.keywords.request-response-state.micro': ['B4', 'B6', 'B8', 'B15'],
  'serverless.twitter-pure': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'serverless.twitter-pure.run': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'group.twitter-pure.store': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'group.twitter-pure.unit': ['B1', 'B2', 'B3', 'B6', 'B13', 'B8', 'B15'],
  'group.twitter-pure.unit.scale-primary': ['B1', 'B2', 'B3', 'B6', 'B13', 'B8', 'B15', '012-R2'],
  'load.default': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'load.lines': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'load.burst': ['B1', 'B2', 'B5', 'B6', 'B13', 'B8', 'B15'],
  'load.strict-query': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'load.stream': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R3'],
  'scale.fixed-under-load': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'scale.reset': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'target.99.99.baseline': ['B6', '012-R1'],
  'target.99.999.baseline': ['B6', '012-R1', '012-R2'],
  'zones.3.baseline': ['B6', '012-R1', '012-R2'],
  'target.99.99.twitter-pure': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R1'],
  'target.99.999.twitter-pure': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R1', '012-R2'],
  'zones.3.twitter-pure': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R1', '012-R2'],
  'target.99.99.twitter-pure.replicas': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R1', '012-R2'],
  'data.store': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R2'],
  'data.relay.polling': ['B6', 'B13', 'B16', 'B8', 'B15'],
  'data.relay.cdc': ['B6', 'B13', 'B16', 'B8', 'B15'],
  'data.cache.redis': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.cache.memcache': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.cache.bergcache': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.cache.cache': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.cache.none': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.cdn': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.tenancy.shared': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.tenancy.per-tenant': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'data.tenancy.hybrid': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15', '012-R4'],
  'flow.workflow.choreographed': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'flow.workflow.orchestrated': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'flow.undo': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'flow.undo.none': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'flow.dead-letter': ['B1', 'B2', 'B6', 'B7', 'B8', 'B15'],
  'flow.failure': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'annotations.lines-win': ['B1', 'B2', 'B6', 'B13', 'B8', 'B15'],
  'ids.each-kind': ['B1', 'B2', 'B6', 'B13', 'B8', 'B9', 'B15', '011-K1', '012-R2'],
  'ids.renamed': ['B1', 'B2', 'B6', 'B13', 'B8', 'B9', 'B15', '011-K1', '012-R2'],
  'update.same': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'update.keeps-work': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'update.orphan': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'update.one-left': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'update.back': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'arch.edit': ['B1', 'B2', 'B3', 'B6', 'B8', 'B15'],
  'arch.style-by-command': ['B6'],
  'arch.no-deploy.scale': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'same-names.micro': ['B1', 'B2', 'B6', 'B8', 'B15'],
  'same-names.eda': ['B6', 'B8', 'B15'],
  'commands.all': ['B1', 'B3', 'B4', 'B6', 'B7', 'B8', 'B15', '012-R2'],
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
const INFRASTRUCTURE = new Set(['client', 'api', 'store', 'bus', 'outbox-relay', 'lb', 'cache', 'read-replica', 'db-replica', 'queue', 'burst-consumer', 'autoscaling', 'health', 'burst-worker', 'read-store-replica', 'tenant-catalog', 'dead-letter', 'dedicated-store']);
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
        // The owner queries the read model, or the cache the read model fills (spec 004); in serverless, through one
        // of the functions its service became.
        const service = (id) => (v.nodes.find((s) => s.id === id)?.role === 'function' ? id.split('/fn/')[0] : id);
        const direct = v.edges.find((x) => x.to === n.id && x.label.startsWith('query') && ['microservice', 'function'].includes(v.nodes.find((s) => s.id === x.from)?.role));
        const fill = v.edges.find((x) => x.from === n.id && x.label.startsWith('fill'));
        // One cache engine serves every read model that uses it, so one of the services querying it is the owner.
        const askers = direct ? [direct.from] : fill ? v.edges.filter((x) => x.to === fill.to && x.label.startsWith('query')).map((x) => x.from) : [];
        assert(askers.some((id) => store.owners.includes(service(id))), `${name}: ${n.label} projects from ${store.label}`);
      }
    }
  }
});

// Spec 002 F4, F5 and F7 (spec 009 B6): Dyad repeated names in some labels and drew invoke arrows.
test('no repeated names and no invoke arrows in any recording', () => {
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
