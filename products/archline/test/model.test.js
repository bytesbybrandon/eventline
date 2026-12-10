import test from 'node:test';
import assert from 'node:assert/strict';
import { createBaseline, reduce, replay, supportedRequirementEvents, metrics } from '../src/model.js';

test('creates single-server baseline', () => {
  const s = createBaseline();
  assert.equal(s.nodes.length, 3);
  assert.deepEqual(s.nodes.map((n) => n.id), ['client', 'api-server', 'database']);
  assert.equal(s.edges.length, 2);
  assert.deepEqual(s.events, []);
});

test('supported events include MVP set', () => {
  const names = supportedRequirementEvents();
  for (const n of [
    'architecture-users-grown',
    'architecture-latency-increased',
    'architecture-fault-tolerance-required',
    'architecture-availability-target-set',
    'architecture-traffic-burst-detected',
  ]) assert(names.includes(n));
});

test('architecture-users-grown adds lb and replicas deterministically', () => {
  const s1 = reduce(createBaseline(), { name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 }, id: 'e1', at: 't' });
  const s2 = reduce(createBaseline(), { name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 }, id: 'e1', at: 't' });
  assert.deepEqual(s1, s2);
  assert(s1.nodes.find((n) => n.id === 'load-balancer'));
  assert.equal(s1.nodes.filter((n) => n.kind === 'service').length, 3);
  assert(s1.edges.find((e) => e.from === 'client' && e.to === 'load-balancer'));
});

test('architecture-latency-increased adds cache and read replica when read_heavy', () => {
  const s = reduce(createBaseline(), { name: 'architecture-latency-increased', params: { p95_ms: 900, read_heavy: true }, id: 'e2', at: 't' });
  assert(s.nodes.find((n) => n.id === 'cache'));
  assert(s.nodes.find((n) => n.id === 'read-replica'));
});

test('architecture-fault-tolerance-required adds zones and db replica', () => {
  const s = reduce(createBaseline(), { name: 'architecture-fault-tolerance-required', params: { zones: 2 }, id: 'e3', at: 't' });
  assert.equal(s.groups.filter((g) => g.kind === 'zone').length, 2);
  assert(s.nodes.find((n) => n.id === 'db-replica'));
});

test('architecture-availability-target-set 99.999 adds redundancy', () => {
  const s = reduce(createBaseline(), { name: 'architecture-availability-target-set', params: { nines: 99.999 }, id: 'e4', at: 't' });
  assert(s.nodes.find((n) => n.id === 'health-checks'));
  assert(s.nodes.find((n) => n.id === 'load-balancer'));
  assert(s.groups.some((g) => g.kind === 'zone'));
});

test('architecture-traffic-burst-detected adds queue worker autoscaling', () => {
  const s = reduce(createBaseline(), { name: 'architecture-traffic-burst-detected', params: { multiplier: 10, duration_min: 15 }, id: 'e5', at: 't' });
  assert(s.nodes.find((n) => n.id === 'queue'));
  assert(s.nodes.find((n) => n.id === 'worker'));
  assert(s.nodes.find((n) => n.id === 'autoscaling'));
});

test('replay applies events in order and is deterministic', () => {
  const events = [
    { name: 'architecture-users-grown', params: { from_rps: 10, to_rps: 800 }, id: 'e1', at: 't1' },
    { name: 'architecture-latency-increased', params: { p95_ms: 700, read_heavy: false }, id: 'e2', at: 't2' },
  ];
  const a = replay(createBaseline(), events);
  const b = replay(createBaseline(), events);
  assert.deepEqual(a, b);
  assert.equal(a.events.length, 2);
  assert(a.nodes.find((n) => n.id === 'cache'));
  assert(a.nodes.find((n) => n.id === 'load-balancer'));
});

test('invalid params and unknown events throw', () => {
  assert.throws(() => reduce(createBaseline(), { name: 'nope', params: {} }), /unknown/);
  assert.throws(() => reduce(createBaseline(), { name: 'architecture-users-grown', params: { from_rps: 10, to_rps: -1 } }), /invalid/);
});

test('reduce attaches summary, changes, and metrics update', () => {
  const s = reduce(createBaseline(), { name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 } });
  const rec = s.events[0];
  assert.match(rec.summary, /Scale for traffic/);
  assert.ok(rec.changes.nodesAdded.length >= 1);
  assert.ok(rec.changes.edgesAdded >= 1);
  const m = metrics(s);
  assert.equal(m.targetRps, 800);
  assert.ok(m.services >= 2);
});
