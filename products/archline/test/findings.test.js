// Spec 002 (issue #12): one test per review finding. Each was committed failing before its fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importEventlineDsl } from '../src/adapters/eventline.js';
import { api, view, serviceKey } from './support/new-api.js';
import { dsl, parse } from './support/scenarios.js';

const style = (mode = 'eda', persistence = 'event-sourced', topology = 'monolith') => api.setTopology(api.setPersistence(api.setMode(api.baseline(), mode), persistence), topology);
const imported = (fixture, opts = {}) => api.importInto(style(opts.mode, opts.persistence, opts.topology), dsl(`${fixture}.dsl`), fixture);
const at = (v, label) => v.nodes.filter((n) => n.label === label || n.baseLabel === label);
const node = (v, label) => { const ns = at(v, label); assert.equal(ns.length, 1, `one node ${label}, found ${ns.length}`); return ns[0]; };
const edges = (v, pred) => v.edges.filter(pred);
const from = (v, id) => v.edges.filter((e) => e.from === id);
const to = (v, id) => v.edges.filter((e) => e.to === id);
const STYLES = [];
for (const mode of ['eda', 'request-response']) for (const persistence of ['event-sourced', 'state']) for (const topology of ['monolith', 'microservices']) STYLES.push({ mode, persistence, topology });

// Draft facts (T002)
test('draft: facts instead of pre-wired edges', () => {
  const d = importEventlineDsl(dsl('rate-limiter.dsl'), { parse, name: 'r' }).value.draft;
  assert.deepEqual(d.edges.filter((e) => ['invoke', 'call', 'trigger', 'project', 'query'].includes(e.rel)), []);
  assert(Array.isArray(d.policies) && d.policies.length > 0);
  assert(d.readModels.some((r) => r.name === 'TierLimit'));
  assert.deepEqual(d.commandReads.find((c) => c.command === 'makeRequest')?.reads, ['TierLimit']);
  const c = importEventlineDsl(dsl('contexts.dsl'), { parse, name: 'c' }).value.draft;
  assert.equal(c.readModels.find((r) => r.name === 'OrderStatus').context, 'Orders');
});

// User Story 1
test('F3: a name that issues commands and works for a policy is one worker, calling owners directly', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(imported('contexts', { topology }));
    const charger = node(v, 'charger');
    assert.equal(charger.role, 'worker', topology);
    assert(!from(v, charger.id).some((e) => ['lb', 'api'].includes(v.nodes.find((n) => n.id === e.to)?.role) && topology === 'microservices'), topology);
    assert(!v.nodes.some((n) => n.role === 'actor' && n.label === 'charger'), topology);
  }
});

test('F4, F5: no name repeats in an edge label or trace list', () => {
  for (const f of ['payment-webhook', 'service-worker', 'rate-limiter', 'twitter-pure', 'contexts']) {
    for (const topology of ['monolith', 'microservices']) {
      const v = view(imported(f, { topology }));
      for (const e of v.edges) { const parts = e.label.split(', '); assert.equal(new Set(parts).size, parts.length, `${f} ${topology} ${e.label}`); }
      for (const n of v.nodes) assert.equal(new Set(n.sourceRefs).size, n.sourceRefs.length, `${f} ${topology} ${n.label}`);
    }
  }
});

test('F5: a policy with no worker is one automation, not a worker named after its event', () => {
  const v = view(imported('service-worker'));
  const auto = node(v, 'orphan-event policy');
  assert.equal(auto.role, 'automation');
  assert.equal(auto.kind, 'automation');
  assert(auto.sourceRefs.includes('orphan-event'));
  assert(!v.nodes.some((n) => n.role === 'worker' && n.label === 'orphan-event'));
});

test('F6: a policy that records events writes them to its owner store, with no arrow to the entry tier', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(imported('twitter-pure', { topology }));
    const w = node(v, 'trending-analyzer');
    const out = from(v, w.id);
    assert(out.some((e) => v.nodes.find((n) => n.id === e.to)?.role === 'store' && e.label === 'append'), topology);
    assert(!out.some((e) => v.nodes.find((n) => n.id === e.to)?.role === 'api'), topology);
  }
});

test('F7: no invoke arrows; one arrow per call, to the owner, never ending at the gateway', () => {
  for (const s of STYLES) {
    for (const f of ['twitter-pure', 'keywords', 'payment-webhook']) {
      const v = view(imported(f, s));
      assert.deepEqual(edges(v, (e) => e.label === 'invoke'), [], `${f} ${JSON.stringify(s)}`);
    }
  }
  const v = view(imported('twitter-pure', { topology: 'microservices' }));
  const calls = from(v, node(v, 'notification-worker').id).filter((e) => e.label === 'sendLikeNotification');
  assert.equal(calls.length, 1);
  assert.notEqual(v.nodes.find((n) => n.id === calls[0].to).role, 'api');
});

test('Q8: an actor that sends no commands has no arrow', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(imported('twitter-pure', { topology }));
    const admin = node(v, 'Admin');
    assert.deepEqual([...from(v, admin.id), ...to(v, admin.id)], [], topology);
  }
});

test('Q6: from reads are drawn caller to callee through the owner', () => {
  const mono = view(imported('rate-limiter'));
  const tier = node(mono, 'TierLimit');
  assert(to(mono, tier.id).some((e) => e.label === 'read' && mono.nodes.find((n) => n.id === e.from).role === 'api'));
  const micro = view(imported('rate-limiter', { topology: 'microservices' }));
  assert(to(micro, node(micro, 'TierLimit').id).some((e) => e.label === 'read'));
});

// User Story 3
const micro = (fixture, opts = {}) => view(imported(fixture, { ...opts, topology: 'microservices' }));
const roleOf = (v, id) => v.nodes.find((n) => n.id === id)?.role;

test('Q12, FR-008: microservices have one bus in every style; stores publish to it; workers hear only the bus', () => {
  for (const mode of ['eda', 'request-response']) {
    for (const persistence of ['event-sourced', 'state']) {
      const base = view(style(mode, persistence, 'microservices'));
      assert.equal(base.nodes.filter((n) => n.role === 'bus').length, 1, `baseline ${mode} ${persistence}`);
      const v = micro('contexts', { mode, persistence });
      const bus = v.nodes.find((n) => n.role === 'bus');
      assert(bus, `${mode} ${persistence}`);
      for (const s of v.nodes.filter((n) => n.role === 'store')) {
        const publishes = persistence === 'state'
          ? from(v, s.id).some((e) => roleOf(v, e.to) === 'outbox-relay')
          : from(v, s.id).some((e) => e.to === bus.id && e.label === 'publish');
        assert(publishes, `${s.label} ${mode} ${persistence}`);
      }
      for (const w of v.nodes.filter((n) => ['worker', 'automation'].includes(n.role))) {
        assert(!to(v, w.id).some((e) => roleOf(v, e.from) === 'store'), `${w.label} ${mode} ${persistence}`);
      }
    }
  }
});

test('F2, FR-009: each event lives only in its recorder owner store; unrecorded events only on the bus', () => {
  for (const persistence of ['event-sourced', 'state']) {
    const v = micro('rate-limiter', { persistence });
    const listing = (ev) => v.nodes.filter((n) => n.role === 'store' && n.sourceRefs.includes(ev)).map((n) => n.label);
    assert.equal(listing('user-auth-failed').length, 1, persistence);
    for (const f of ['twitter-pure', 'contexts', 'rate-limiter']) {
      const w = micro(f, { persistence });
      const seen = new Map();
      for (const s of w.nodes.filter((n) => n.role === 'store')) for (const r of s.sourceRefs) { assert(!seen.has(r), `${f} ${r} in ${seen.get(r)} and ${s.label}`); seen.set(r, s.label); }
    }
    const t = micro('twitter-pure', { persistence });
    assert(t.nodes.find((n) => n.role === 'bus').sourceRefs.includes('user-created'), persistence);
    assert(!t.nodes.some((n) => n.role === 'store' && n.sourceRefs.includes('user-created')), persistence);
  }
});

test('Q7: each trigger reaches its consumer once', () => {
  const v = micro('rate-limiter');
  const keys = v.edges.filter((e) => ['worker', 'automation'].includes(roleOf(v, e.to))).map((e) => `${e.to}:${e.label}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('Q5, FR-010: a read model belongs to one service and is queried through it', () => {
  const v = micro('contexts');
  const status = node(v, 'OrderStatus');
  const orders = node(v, 'Orders Service');
  assert(edges(v, (e) => e.from === orders.id && e.to === status.id && e.label === 'query').length === 1);
  assert(!from(v, status.id).some((e) => roleOf(v, e.to) === 'api'));
  assert(edges(v, (e) => roleOf(v, e.from) === 'api' && e.to === orders.id).length >= 1);
});

test('Q14: a state database lists the events its service records', () => {
  const v = micro('contexts', { persistence: 'state' });
  assert(node(v, 'Orders Database').sourceRefs.includes('order-placed'));
  assert(node(v, 'Payments Database').sourceRefs.includes('payment-captured'));
});

test('Q4, FR-011: a unit keeps each member and store, groups them, and member scale wins', () => {
  let doc = api.importInto(style('eda', 'event-sourced', 'microservices'), dsl('contexts.dsl'), 'contexts');
  doc = api.scale(api.group(doc, 'Fulfilment', ['Payments', 'Shipping'], 'deployment'), 'og:fulfilment', 3);
  let v = view(doc);
  for (const name of ['Payments', 'Shipping']) {
    assert.equal(node(v, `${name} Service`).instances, 3, name);
    assert.equal(at(v, `${name} Event Store`).length, 1, name);
  }
  const unit = v.groups.find((g) => g.kind === 'unit');
  assert.deepEqual([...unit.members].sort(), [serviceKey('Payments'), serviceKey('Shipping')].sort());
  v = view(api.scale(doc, serviceKey('Payments'), 5));
  assert.equal(node(v, 'Payments Service').instances, 5);
  assert.equal(node(v, 'Shipping Service').instances, 3);
});

test('core service exists only when something falls back to it', () => {
  assert.equal(at(micro('contexts'), 'Core Service').length, 0);
  assert.equal(at(micro('twitter-pure'), 'Core Service').length, 1);
  assert.equal(at(view(style('eda', 'event-sourced', 'microservices')), 'Core Service').length, 1);
});

// User Story 2
const withReq = (doc, ...reqs) => reqs.reduce((d, [k, p]) => api.apply(d, k, p), doc);

test('F1: the health check shows the highest availability target', () => {
  const v = view(withReq(api.baseline(), ['availability-4', { nines: 99.99 }], ['availability-5', { nines: 99.999 }]));
  assert.equal(node(v, 'Health Checks / Failover').meta.nines, 99.999);
});

test('Q1: clients enter through the load balancer whenever the entry tier has several instances', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(withReq(style('eda', 'event-sourced', topology), ['faulttolerance', { zones: 3 }]));
    const lb = v.nodes.find((n) => n.role === 'lb');
    assert(lb, topology);
    assert(!v.edges.some((e) => roleOf(v, e.from) === 'client' && roleOf(v, e.to) === 'api'), topology);
  }
});

test('Q2: caches sit in front of read models, one per store with read models', () => {
  const v = view(withReq(imported('contexts', { topology: 'microservices' }), ['latency', { p95_ms: 900, read_heavy: false }]));
  // Shapes as amended by spec 004: the owner queries the cache and the read model fills it.
  const cache = node(v, 'Orders Cache');
  assert(edges(v, (e) => e.from === node(v, 'Orders Service').id && e.to === cache.id && e.label === 'query').length === 1);
  assert(edges(v, (e) => e.from === node(v, 'OrderStatus').id && e.to === cache.id && e.label === 'fill').length === 1);
  assert.equal(at(v, 'Payments Cache').length, 0);
  const b = view(withReq(api.baseline(), ['latency', { p95_ms: 900, read_heavy: false }]));
  assert(edges(b, (e) => roleOf(b, e.from) === 'api' && roleOf(b, e.to) === 'cache' && e.label === 'read, fill').length === 1);
});

test('Q3: a read replica is typed like its store, caches have one source, labels follow the persistence', () => {
  for (const persistence of ['event-sourced', 'state']) {
    const v = view(withReq(api.setPersistence(api.baseline(), persistence), ['latency', { p95_ms: 900, read_heavy: true }]));
    const replica = v.nodes.find((n) => n.role === 'read-replica');
    assert.equal(replica.kind, v.nodes.find((n) => n.role === 'store').kind, persistence);
    // Spec 004: the cache has no edges of its own; one read-on-miss source; write labels follow the persistence.
    const cache = v.nodes.find((n) => n.role === 'cache');
    assert.equal(from(v, cache.id).length, 0, persistence);
    assert.equal(v.edges.filter((e) => e.label.endsWith('read on miss')).length, 1, persistence);
    const wrong = persistence === 'event-sourced' ? 'write' : 'append';
    assert(!v.edges.some((e) => e.label.split(', ')[0] === wrong && roleOf(v, e.to) === 'store'), persistence);
  }
});

test('Q10: burst writes go writer, queue, consumer, store, and writers stop writing the store directly', () => {
  const v = view(withReq(api.baseline(), ['burst', { multiplier: 10, duration_min: 15 }]));
  const store = v.nodes.find((n) => n.role === 'store');
  const consumer = v.nodes.find((n) => n.role === 'burst-consumer');
  assert(consumer);
  assert.deepEqual(to(v, store.id).filter((e) => ['append', 'write'].includes(e.label)).map((e) => e.from), [consumer.id]);
});

test('F8: autoscaling points only at services that follow traffic', () => {
  let doc = api.scale(imported('contexts', { topology: 'microservices' }), serviceKey('Orders'), 4);
  let v = view(withReq(doc, ['burst', { multiplier: 10, duration_min: 15 }]));
  const auto = v.nodes.find((n) => n.role === 'autoscaling');
  const targets = from(v, auto.id).filter((e) => e.label === 'scale').map((e) => e.to);
  assert(!targets.includes(serviceKey('Orders')));
  assert(targets.includes(serviceKey('Payments')));
  for (const n of ['Payments', 'Shipping']) doc = api.scale(doc, serviceKey(n), 2);
  v = view(withReq(doc, ['burst', { multiplier: 10, duration_min: 15 }]));
  assert(!v.nodes.some((n) => n.role === 'autoscaling' && from(v, n.id).some((e) => e.to.startsWith('el:'))));
});

// User Story 4
test('Q13: the baseline writes its store and the entry is API Server in both modes', () => {
  for (const mode of ['eda', 'request-response']) {
    for (const persistence of ['event-sourced', 'state']) {
      const v = view(style(mode, persistence));
      const writeLabel = persistence === 'event-sourced' ? 'append' : 'write';
      assert(v.edges.some((e) => roleOf(v, e.from) === 'api' && roleOf(v, e.to) === 'store' && e.label === writeLabel), `${mode} ${persistence}`);
      assert.equal(v.nodes.find((n) => n.role === 'api').label, 'API Server', `${mode} ${persistence}`);
    }
  }
});

// Second review of the new recordings
test('N1: a cache keeps one backing source when both latency requirements are recorded', () => {
  for (const topology of ['monolith', 'microservices']) {
    const v = view(withReq(style('eda', 'event-sourced', topology), ['latency', { p95_ms: 900, read_heavy: true }], ['latency-light', { p95_ms: 300, read_heavy: false }]));
    // Spec 004: one read-on-miss source per writer.
    const misses = v.edges.filter((e) => e.label.endsWith('read on miss')).map((e) => e.from);
    assert.equal(new Set(misses).size, misses.length, topology);
  }
});

test('N2: a policy owner falls back to the service that records the same events before the core service', () => {
  const v = micro('rate-limiter');
  const auto = node(v, 'unavailable-shard-request-received policy');
  const target = from(v, auto.id).find((e) => e.label === 'append').to;
  assert(v.nodes.find((n) => n.id === target).sourceRefs.includes('request-logged'));
});

test('N3: the gateway arrow to the core service lists its own commands, or is absent; core writes only what it records', () => {
  const t = micro('twitter-pure');
  const core = node(t, 'Core Service');
  assert(!t.edges.some((e) => e.to === core.id && roleOf(t, e.from) === 'api' && e.label === 'route'));
  assert(!from(t, core.id).some((e) => e.label === 'append'));
  const r = micro('rate-limiter');
  const rcore = node(r, 'Core Service');
  assert(r.edges.some((e) => e.to === rcore.id && roleOf(r, e.from) === 'api' && e.label.split(', ').includes('authenticate')));
});

test('N4: projections are labelled project in both persistences', () => {
  for (const persistence of ['event-sourced', 'state']) {
    for (const topology of ['monolith', 'microservices']) {
      const v = view(imported('twitter-pure', { persistence, topology }));
      assert(!v.edges.some((e) => e.label === 'read' && roleOf(v, e.from) === 'store'), `${persistence} ${topology}`);
    }
  }
});

test('N6: a read model on a shared store projects all events in that store from it, not also from the bus', () => {
  const doc = api.group(imported('contexts', { topology: 'microservices' }), 'Everything', ['Orders', 'Payments', 'Shipping'], 'store');
  const v = view(doc);
  const sources = to(v, node(v, 'OrderStatus').id).filter((e) => e.label === 'project').map((e) => roleOf(v, e.from));
  assert.deepEqual(sources, ['store']);
});
