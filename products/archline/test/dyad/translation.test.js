// Phase 0 tests of spec 009 (Appendix D import-and-trace, microservices, operation-load, data-stores and "Suggested new tests": translation; target test/adapters.test.js, import-draft, update-model), written to Dyad's engine at e073b39. They are todo on archline's engine until the
// phase named in each, and run as real tests on Dyad's through scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, parse, todo, archlineOnly, fixture, labels, count, messages } from '../support/dyad-engine.js';
import { dyadApi, serviceKey, readModelKey } from '../support/new-api.js';

const PHASE2 = todo('phase 2');
const api = () => dyadApi(engine, parse);
const micro = (a, name = 'twitter-pure') => a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), fixture(name), name);
const monolith = (a, name = 'twitter-pure') => a.importInto(a.baseline(), fixture(name), name);

const ORDERING = ['actor Customer', 'context Ordering {', '  boundary Order(orderId)', '  customer -> placeOrder(orderId) in Order(orderId)', '    --[default]--> [order-placed { orderId }]',
  '  customer -> cancelOrder(orderId) in Order(orderId)', '    --[default]--> [order-cancelled { orderId }]', '}', 'context Billing {', '  customer -> payInvoice(invoiceId)', '    --[default]--> [invoice-paid { invoiceId }]', '}'].join('\n');
const TINDER = fixture('tinder');
const ORDERS = ['actor Customer', 'boundary Orders(orderId) @arch.shard(orderId)', 'customer -> placeOrder(orderId) in Orders(orderId)', '  --[default]--> [order-placed { orderId }]',
  'readmodel OrderStatus(orderId) = [order-placed(orderId)] => { orderId } @arch.cache(redis, ttl=5m)', 'readmodel OrderHistory(orderId) = [order-placed(orderId)] => { orderId } @arch.cache(memcache)'].join('\n');
const nodeOf = (doc, re) => engine.project(doc).nodes.find((x) => re.test(x.label));
const into = (doc, id) => engine.project(doc).edges.filter((e) => e.to === id);

test('twitter-pure yields TweetFeed, UserTimeline and UserFollows, with no unbound commands', { todo: PHASE2 }, () => {
  const { draft } = engine.importEventlineDsl(fixture('twitter-pure'), { parse, name: 'twitter-pure' }).value;
  assert.deepEqual(draft.services.map((s) => s.label).sort(), ['TweetFeed', 'UserFollows', 'UserTimeline']);
  const bound = new Set(draft.services.flatMap((s) => s.commands));
  assert.deepEqual(draft.commands.map((c) => c.name).filter((c) => !bound.has(c)), []);
});

test('a context containing a boundary yields one service, named after the context', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.importInto(a.setTopology(a.baseline(), 'microservices'), ORDERING, 'shop');
  const l = labels(doc);
  for (const re of [/^Ordering Service/, /^Billing Service/, /^Ordering Event Store/, /^Billing Event Store/]) assert.ok(l.some((x) => re.test(x)), String(re));
  assert.equal(count(doc, /^Order Service|^Core Service/), 0);
});

test('an import replaces the baseline Client with the model\'s actors and draws its workers', { todo: PHASE2 }, () => {
  const a = api();
  assert.ok(labels(a.baseline()).some((l) => /^Client/.test(l)));
  const doc = monolith(a);
  assert.ok(labels(doc).includes('User'));
  assert.equal(count(doc, /^Client/), 0);
  assert.ok(nodeOf(doc, /notification-worker/).sourceRefs.includes('notification-worker'));
});

test('text eventline cannot read is refused by the adapter', { todo: PHASE2 }, () => {
  let r;
  try { r = engine.importEventlineDsl('this is { not eventline', { parse, name: 'bad' }); } catch (e) { r = { ok: false, thrown: e }; }
  assert.equal(r.ok, false);
});

test('updating the model keeps the text and the choices made about it', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.setZones(monolith(a), 2);
  const updated = a.update(doc, `${fixture('twitter-pure')}\nactor Moderator\n`, 'twitter-pure');
  assert.ok(labels(updated).some((l) => /^Moderator/.test(l)));
  assert.ok(labels(updated).some((l) => /^Load Balancer/.test(l)));
  assert.equal(updated.draft.source.name, 'twitter-pure');
  assert.match(updated.draft.source.text, /actor Moderator/);
  assert.deepEqual(updated.history.map((e) => e.name), ['architecture-zones-set', 'architecture-model-updated']);
});

// B1: the event-driven split design has an event bus, the tenth label beside Dyad's nine and the client.
test('declared services own the commands they are written with', { skip: archlineOnly('B1') }, () => {
  const a = api();
  const doc = a.importInto(a.setTopology(a.baseline(), 'microservices'), TINDER, 'Tinder');
  for (const name of ['SwipeService', 'ProfileService', 'MatchService']) {
    assert.equal(labels(doc).filter((l) => l === name).length, 1, name);
    assert.equal(count(doc, new RegExp(`^${name} Event Store`)), 1, name);
  }
  assert.equal(count(doc, /^Core /), 0);
  assert.equal(labels(doc).length, 11);
  const match = nodeOf(doc, /^MatchService$/);
  const feeds = into(doc, match.id).map((e) => e.label);
  assert.ok(feeds.includes('profile-interests-updated'), feeds.join());
});

test('@arch annotations set caches and shard keys, and .arch lines win over them', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.importInto(a.baseline(), ORDERS, 'orders');
  assert.ok(labels(doc).some((l) => /^Redis/.test(l)));
  assert.ok(labels(doc).some((l) => /^Memcache/.test(l)));
  assert.equal(nodeOf(doc, /^Event Store/).shard, 'orderId');
  const won = a.lines(doc, 'cache OrderStatus memcache', 'primary { shard: none }');
  assert.equal(count(won, /^Redis/), 0);
  assert.ok(labels(won).some((l) => /^Memcache/.test(l)));
  assert.equal(nodeOf(won, /^Event Store/).shard, null);
});

test('an @arch annotation archline cannot read stops the import with its line', { todo: PHASE2 }, () => {
  const r = engine.importEventlineDsl(ORDERS.replace('@arch.shard(orderId)', '@arch.shard(customerId)'), { parse, name: 'orders' });
  assert.equal(r.ok, false);
  assert.match(r.error.message, /Write @arch\.shard\(field\), with one of the boundary's parameters \(orderId\) \(line 2\)/);
});
