// Spec 004 (issue #24): the Dyad arrow standard. Pulls are marked; slow reads use the Dyad cache shapes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { api, view } from './support/archline.js';
import { engine, parse, fixture } from './support/dyad-engine.js';
import { dyadApi } from './support/new-api.js';
import { scenarios } from './support/scenarios.js';

const docs = Object.fromEntries(Object.entries(scenarios(dyadApi(engine, parse), fixture)).filter(([, d]) => !d.failed));
const roleOf = (v, id) => v.nodes.find((n) => n.id === id)?.role;
const NOT_EVENTS = new Set(['publish', 'outbox events', 'replicate', 'project', 'query', 'read', 'fill']);
function expectedPull(v, e) {
  const from = roleOf(v, e.from), to = roleOf(v, e.to);
  // A read model's feed is a pull.
  if (e.label === 'project' && to === 'read-model') return true;
  // Dyad's relays name how they read the outbox, and a fan-out reads its stream.
  if (['dequeue', 'outbox events', 'poll outbox', 'tail log'].includes(e.label) || (e.label === 'stream' && to === 'fanout')) return true;
  return ['store', 'dedicated-store', 'bus'].includes(from) && ['worker', 'automation', 'service', 'microservice', 'orchestrator'].includes(to) && !NOT_EVENTS.has(e.label);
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

// Spec 009: slow reads are .arch choices now (Appendix E, Q2 and Q3 moot); a cache line still has no edges of its own,
// which SC-002 checks on every scenario.
test('US3: the relay reads the outbox as a pull', () => {
  const v = view(style('state', 'microservices'));
  const e = v.edges.find((x) => roleOf(v, x.to) === 'outbox-relay');
  assert.equal(e.label, 'outbox events');
  assert.equal(e.pull, true);
});

// B4 (spec 009 FR-012): a read model's feed is labelled project in every style, where Dyad wrote read over a state store.
const a = dyadApi(engine, parse);
const STYLES = ['eda', 'request-response'].flatMap((mode) => ['event-sourced', 'state'].flatMap((persistence) => ['monolith', 'microservices', 'serverless'].map((topology) => [mode, persistence, topology])));
test('B4: every feed into a read model is labelled project', () => {
  for (const s of STYLES) {
    const v = view(a.importInto(a.style(a.baseline(), ...s), fixture('twitter-pure'), 'twitter-pure'));
    const feeds = v.edges.filter((e) => roleOf(v, e.to) === 'read-model' && e.label !== 'query');
    assert.ok(feeds.length, s.join(' '));
    assert.deepEqual([...new Set(feeds.map((e) => e.label))], ['project'], s.join(' '));
  }
});

// B5 (spec 009 FR-013): writes keep the persistence's label, append when event-sourced, where Dyad's burst worker wrote write.
test('B5: the burst worker appends to an event store and writes to a database', () => {
  for (const [persistence, label] of [['event-sourced', 'append'], ['state', 'write']]) {
    const doc = a.lines(a.importInto(a.style(a.baseline(), 'eda', persistence, 'monolith'), fixture('twitter-pure'), 'twitter-pure'), 'C: postTweet (2k rps, burst x10) -> <100ms ack p99 | PA/EL');
    const v = view(doc);
    const writes = v.edges.filter((e) => roleOf(v, e.from) === 'burst-worker' && roleOf(v, e.to) === 'store');
    assert.deepEqual(writes.map((e) => e.label), [label], persistence);
  }
});
