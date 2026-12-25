// Spec 012 (#231): every tier that runs more than one copy is one node, labelled by one copy and its count (×n or
// ×n–m), with the count in instances and ceiling; the entry tier is no longer copied when it isn't sized from loads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { api, view, dsl } from './support/archline.js';
import { metrics } from '../src/index.js';

const micro = () => api.importInto(api.style(api.baseline(), 'eda', 'event-sourced', 'microservices'), dsl('twitter-pure.dsl'), 't');
const roles = (doc, role) => view(doc).nodes.filter((n) => n.role === role);
const labelled = (doc, re) => view(doc).nodes.filter((n) => re.test(n.label));

test('012 US1: zones without loads give one API Server node with the count', () => {
  const v = view(api.setZones(api.baseline(), 3));
  const entry = v.nodes.filter((n) => n.role === 'api');
  assert.deepEqual(entry.map(({ id, label, instances, ceiling }) => ({ id, label, instances, ceiling })), [{ id: 'b:api-1', label: 'API Server ×3', instances: 3, ceiling: 3 }]);
  assert.equal(entry[0].replica, undefined);
  assert.deepEqual(v.edges.filter((e) => e.from === 'r:lb').map((e) => [e.to, e.label]), [['b:api-1', 'route']]);
});

test('012 US1: a target without loads gives the gateway the same count form as the services', () => {
  const doc = api.setTarget(micro(), '99.99%');
  assert.deepEqual(roles(doc, 'api').map((n) => n.label), ['API Gateway ×2']);
  for (const s of roles(doc, 'microservice')) assert.match(s.label, / ×2$/, s.label);
});

test('012 US1: a target on a design with loads still raises the sized entry tier', () => {
  const doc = api.setTarget(api.lines(micro(), 'C: PostTweet (100 rps)'), '99.99%');
  assert.deepEqual(roles(doc, 'api').map((n) => [n.label, n.instances]), [['API Gateway ×2', 2]]);
});

test('012 US1: a serverless gateway has no count', () => {
  const doc = api.setTarget(api.importInto(api.style(api.baseline(), 'eda', 'event-sourced', 'serverless'), dsl('twitter-pure.dsl'), 't'), '99.99%');
  assert.deepEqual(roles(doc, 'api').map((n) => [n.label, n.instances ?? 1]), [['API Gateway', 1]]);
});

test('012 US2: a primary store\'s copies are one DB Replica node, from its line or from zones', () => {
  const doc = api.lines(micro(), 'zones 3', 'primary TweetFeed { replicas: 2 }');
  assert.deepEqual(labelled(doc, /^TweetFeed DB Replica/).map((n) => [n.label, n.instances]), [['TweetFeed DB Replica ×2', 2]]);
  assert.deepEqual(labelled(doc, /^UserFollows DB Replica/).map((n) => n.label), ['UserFollows DB Replica']);
  assert.deepEqual(labelled(doc, /Replicas/), []);
});

test('012 US2: a read store\'s copy hides ×1, and a lagging read\'s copies show their count', () => {
  const one = api.lines(micro(), 'store Timelines { readmodels: UserTimeline; replicas: 1 }');
  assert.deepEqual(labelled(one, /^Timelines Replica/).map((n) => [n.label, n.instances]), [['Timelines Replica', 1]]);
  const two = api.lines(micro(), 'store Timelines { readmodels: UserTimeline; replicas: 2 }');
  assert.deepEqual(labelled(two, /^Timelines Replica/).map((n) => n.label), ['Timelines Replica ×2']);
  const lag = api.lines(micro(), 'cache UserTimeline none', 'Q: UserTimeline (25k rps) -> <200ms p95 | PA/EL');
  assert.deepEqual(labelled(lag, /^UserTimeline Replica/).map((n) => [n.label, n.instances]), [['UserTimeline Replica ×2', 2]]);
  // D11: replicas are provisioned for the peak, so a burst raises their count rather than giving a range.
  const burst = api.lines(micro(), 'cache UserTimeline none', 'Q: UserTimeline (25k rps, burst x2) -> <200ms p95 | PA/EL');
  assert.deepEqual(labelled(burst, /^UserTimeline Replica/).map((n) => [n.label, n.instances, n.ceiling]), [['UserTimeline Replica ×4', 4, 4]]);
});

test('012 US2: the stream fan-out carries its count', () => {
  const [fanout] = roles(api.lines(micro(), 'S: UserTimeline (100k msg/s)'), 'fanout');
  assert.equal(fanout.label, `UserTimeline Fan-out ×${fanout.instances}`);
  assert.ok(fanout.instances > 1);
  // D5: a burst gives the fan-out a range, as it gives a service.
  const [burst] = roles(api.lines(micro(), 'S: UserTimeline (100k msg/s, burst x2)'), 'fanout');
  assert.deepEqual([burst.label, burst.instances, burst.ceiling], ['UserTimeline Fan-out ×10–20', 10, 20]);
});

test('012 US2: dedicated tenant copies count one per dedicated tenant, labelled from the original', () => {
  const doc = api.lines(micro(), 'primary TweetFeed { replicas: 2 }', 'tenancy hybrid by userId { dedicated: acme, globex }');
  const store = labelled(doc, /^Dedicated TweetFeed .*Store/)[0];
  assert.deepEqual([store.label, store.instances], ['Dedicated TweetFeed Event Store ×2', 2]);
  assert.deepEqual(labelled(doc, /^Dedicated TweetFeed DB Replica/).map((n) => [n.label, n.instances]), [['Dedicated TweetFeed DB Replica ×4', 4]]);
});

test('012 US2: metrics count replicas from instances, and no node carries count', () => {
  const doc = api.lines(micro(), 'zones 2', 'primary TweetFeed { replicas: 2 }', 'store Timelines { readmodels: UserTimeline; replicas: 3 }');
  const v = view(doc);
  const copies = v.nodes.filter((n) => n.role === 'db-replica' || n.role === 'read-store-replica');
  assert.equal(metrics(doc).replicas, copies.reduce((n, c) => n + (c.instances ?? 1), 0));
  assert.deepEqual(v.nodes.filter((n) => 'count' in n).map((n) => n.id), []);
});
