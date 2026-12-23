// Issue #244: pins the branches of applyDraft and the slow-reads rule that no scenario reaches, before they are split.
import test from 'node:test';
import assert from 'node:assert/strict';
import { baseline, applyDraft } from '../src/domain/graph.js';
import { REQUIREMENTS } from '../src/domain/requirements.js';

const minimal = (more = {}) => ({ nodes: [], edges: [], groups: [], ...more });
const imported = (topology, draft) => { const g = baseline('eda', 'event-sourced', topology); applyDraft(g, draft); return g; };
const edges = (g) => g.edges.map((e) => `${e.from} > ${e.to}: ${e.label}`);
const traced = (g) => g.nodes.filter((n) => n.sourceRefs?.length).map((n) => [n.id, n.sourceRefs]);

test('a draft with only nodes, edges and groups lays out the bare baseline', () => {
  const mono = imported('monolith', minimal());
  assert.deepEqual(mono.nodes.map((n) => n.id), ['b:api-1', 'b:store']);
  assert.deepEqual(edges(mono), ['b:api-1 > b:store: query', 'b:api-1 > b:store: append']);
  const micro = imported('microservices', minimal());
  assert.deepEqual(micro.nodes.map((n) => n.id), ['b:api-1', 'b:bus', 'b:svc-core', 'b:svc-core/store']);
  // The core service records nothing, so it keeps its query and loses its append.
  assert.deepEqual(edges(micro), ['b:svc-core > b:svc-core/store: query', 'b:svc-core/store > b:bus: publish']);
});

test('a draft listing events places them before its store refs', () => {
  const draft = minimal({ events: ['a-happened'], storeRefs: ['ignored'] });
  assert.deepEqual(traced(imported('monolith', draft)), [['b:store', ['a-happened']]]);
  assert.deepEqual(traced(imported('microservices', draft)), [['b:bus', ['a-happened']]]);
});

test('a read of a read model the draft does not have draws nothing', () => {
  const draft = minimal({
    nodes: [{ key: 'w', role: 'worker', kind: 'worker', label: 'w', refs: [] }],
    policies: [{ key: 'p', worker: 'w', calls: [], records: [], reads: ['Nope'] }],
    commandReads: [{ command: 'c', reads: ['Nope'] }],
  });
  assert.deepEqual(edges(imported('monolith', draft)), ['b:api-1 > b:store: query', 'b:api-1 > b:store: append']);
});

test('slow reads: read heavy after light moves the projection of an already cached read model to the replica', () => {
  const g = baseline('request-response', 'state', 'monolith');
  applyDraft(g, minimal({ nodes: [{ key: 'rm', role: 'read-model', kind: 'read-model', label: 'R', refs: [] }], readModels: [{ key: 'rm', name: 'R', sources: [] }] }));
  const cut = (read_heavy) => REQUIREMENTS['architecture-latency-increased'].apply(g, { p95_ms: 900, read_heavy });
  cut(false);
  cut(true);
  assert.deepEqual(edges(g), ['b:api-1 > b:store: query', 'b:api-1 > b:store: write', 'b:api-1 > r:cache: query', 'rm > r:cache: fill', 'b:store > r:read-replica: replicate', 'r:read-replica > rm: project']);
});

test('slow reads: an owner that only queries reads on a miss, and a second cache-aside pass leaves it alone', () => {
  const g = imported('microservices', minimal());
  const cut = () => REQUIREMENTS['architecture-latency-increased'].apply(g, { p95_ms: 300, read_heavy: false });
  const expected = ['b:svc-core/store > b:bus: publish', 'b:svc-core > b:svc-core/r:cache: read, fill', 'b:svc-core > b:svc-core/store: read on miss'];
  cut();
  assert.deepEqual(edges(g), expected);
  cut();
  assert.deepEqual(edges(g), expected);
});
