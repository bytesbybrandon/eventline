// Spec 004 (issue #24): the Dyad arrow standard. Pulls are marked; slow reads use the Dyad cache shapes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scenarios, dsl } from './support/scenarios.js';
import { api, view } from './support/new-api.js';

const docs = scenarios(api);
const roleOf = (v, id) => v.nodes.find((n) => n.id === id)?.role;
const NOT_EVENTS = new Set(['publish', 'outbox events', 'replicate', 'project', 'query', 'read', 'fill']);
function expectedPull(v, e) {
  const from = roleOf(v, e.from), to = roleOf(v, e.to);
  if (e.label === 'project' && to === 'read-model') return true;
  if (e.label === 'dequeue' || e.label === 'outbox events') return true;
  return ['store', 'bus'].includes(from) && ['worker', 'automation', 'service', 'microservice'].includes(to) && !NOT_EVENTS.has(e.label);
}

test('SC-001: every edge is a pull exactly when the standard says so', () => {
  for (const [name, doc] of Object.entries(docs)) {
    const v = view(doc);
    for (const e of v.edges) assert.equal(Boolean(e.pull), expectedPull(v, e), `${name}: ${e.from} -[${e.label}]-> ${e.to}`);
  }
});

test('SC-002: no cache has an edge of its own, and each writer reads on miss from one source per store', () => {
  for (const [name, doc] of Object.entries(docs)) {
    const v = view(doc);
    for (const c of v.nodes.filter((n) => n.role === 'cache')) {
      assert.deepEqual(v.edges.filter((e) => e.from === c.id).map((e) => e.label), [], `${name}: ${c.label}`);
    }
    const misses = v.edges.filter((e) => e.label.endsWith('read on miss'));
    const keys = misses.map((e) => `${e.from}`);
    assert.equal(new Set(keys).size, keys.length, name);
  }
});

const style = (persistence = 'event-sourced', topology = 'monolith') => api.setTopology(api.setPersistence(api.baseline(), persistence), topology);
const slow = (doc, heavy) => api.apply(doc, heavy ? 'latency' : 'latency-light', heavy ? { p95_ms: 900, read_heavy: true } : { p95_ms: 300, read_heavy: false });
const edge = (v, from, label, to) => v.edges.find((e) => roleOf(v, e.from) === from && e.label === label && roleOf(v, e.to) === to);

test('US2 AC2: without read models, cache-aside with a merged write and read-on-miss edge', () => {
  for (const [persistence, write] of [['event-sourced', 'append'], ['state', 'write']]) {
    const v = view(slow(style(persistence), false));
    assert(edge(v, 'api', 'read, fill', 'cache'), persistence);
    assert(edge(v, 'api', `${write}, read on miss`, 'store'), persistence);
    assert(!edge(v, 'api', 'query', 'store') && !edge(v, 'api', write, 'store'), persistence);
    const h = view(slow(style(persistence), true));
    assert(edge(h, 'api', write, 'store') && edge(h, 'api', 'read on miss', 'read-replica'), persistence);
  }
});

test('US2 AC4: either order of the latency requirements gives the same edges', () => {
  const a = view(slow(slow(style(), false), true));
  const b = view(slow(slow(style(), true), false));
  const key = (v) => v.edges.map((e) => `${roleOf(v, e.from)} -[${e.label}]-> ${roleOf(v, e.to)}`).sort();
  assert.deepEqual(key(a), key(b));
});

test('US2 AC1: with read models, the owner queries the cache and the read model fills it; decision reads stay direct', () => {
  const ctx = api.importInto(style('event-sourced', 'microservices'), dsl('contexts.dsl'), 'contexts');
  const v = view(slow(ctx, false));
  const orders = v.nodes.find((n) => n.label === 'Orders Service');
  const status = v.nodes.find((n) => n.label === 'OrderStatus');
  const cache = v.nodes.find((n) => n.role === 'cache');
  assert(v.edges.find((e) => e.from === orders.id && e.to === cache.id && e.label === 'query'));
  assert(v.edges.find((e) => e.from === status.id && e.to === cache.id && e.label === 'fill' && !e.pull));
  assert(!v.edges.find((e) => e.from === orders.id && e.to === status.id && e.label === 'query'));
  const r = view(slow(api.importInto(style(), dsl('rate-limiter.dsl'), 'rate-limiter'), false));
  assert(edge(r, 'api', 'read', 'read-model'));
});

test('US3: the relay reads the outbox as a pull', () => {
  const v = view(style('state', 'microservices'));
  const e = v.edges.find((x) => roleOf(v, x.to) === 'outbox-relay');
  assert.equal(e.label, 'outbox events');
  assert.equal(e.pull, true);
});
