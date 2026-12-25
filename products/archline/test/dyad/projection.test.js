// Phase 0 tests of spec 009 (Appendix D availability, cdn, data-stores, edge-direction, failure-handling, microservices, operation-load, outbox-relay, read-latency, serverless, service-groupings, service-scaling, style-*, tenancy, workflows; target the command slices, test/arrows.test.js and golden), written to Dyad's engine at e073b39. They are todo on archline's engine until the
// phase named in each, and run as real tests on Dyad's through scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, parse, todo, archlineOnly, fixture, labels, count, messages } from '../support/dyad-engine.js';
import { dyadApi, serviceKey, readModelKey } from '../support/new-api.js';

const PHASE2 = todo('phase 2');
const api = () => dyadApi(engine, parse);
const micro = (a, name = 'twitter-pure') => a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), fixture(name), name);
const monolith = (a, name = 'twitter-pure') => a.importInto(a.baseline(), fixture(name), name);

const TINDER = fixture('tinder');
const PHASE3_B1 = todo('phase 2; B1 and B2 change the bus and relays in phase 3');
const has = (doc, re) => labels(doc).some((l) => re.test(l));
const nodeOf = (doc, re) => engine.project(doc).nodes.find((x) => re.test(x.label));
const edgesOf = (doc) => engine.project(doc).edges;
const SHOP = 'actor Customer\n\ncustomer -> placeOrder(orderId)\n  --[default]--> [order-placed { orderId }]\n\nreadmodel OrderStatus(orderId) = [order-placed(orderId)] => { orderId }';
const shop = (a, lines) => a.editArch(a.importInto(a.baseline(), SHOP, 'shop'), `arch 1\nstyle eda event-sourced monolith\n${lines}\n`);

test('a target and zones shape the whole design, even without a model', { todo: PHASE2 }, () => {
  const a = api();
  assert.equal(a.app.setTarget(a.baseline(), 'always').error.code, 'target-invalid');
  const t = a.setTarget(a.baseline(), '99.99');
  assert.match(t.arch, /target 99\.99%/);
  // Spec 012 R1: the entry tier is one node with its count, not numbered copies.
  for (const re of [/^Health Checks/, /^Load Balancer/, /^API Server ×2$/]) assert.ok(has(t, re), String(re));
  assert.ok(!has(t, /^API Server ×3/));
  const z = a.setResponseTime(a.setZones(t, 3), '100ms p99');
  assert.ok(has(z, /^API Server ×3$/) && has(z, /^DB Replica/));
  const m = engine.metrics(z);
  assert.deepEqual([m.availability, m.zones, m.responseTime], [99.99, 3, '<100ms p99']);
  const cleared = a.setZones(z, null);
  assert.ok(!has(cleared, /^DB Replica/));
  assert.match(cleared.arch, /target 99\.99%\ndefault \(\) -> <100ms p99/);
  assert.doesNotMatch(cleared.arch, /zones/);
});

test('a CDN takes its share of the read load, and a strict query gets none', { todo: PHASE2 }, () => {
  const a = api();
  const loaded = a.setOperation(monolith(a), { kind: 'Q', operation: 'UserProfile', scale: '50k rps' });
  assert.ok(has(loaded, /^API Server ×72/));
  const cdn = a.setCdn(loaded, { readModel: readModelKey('UserProfile'), on: true, ttl: '60s' });
  assert.ok(has(cdn, /^API Server ×8/));
  const strict = a.setOperation(cdn, { kind: 'Q', operation: 'UserProfile', scale: '50k rps', consistency: 'PC/EC' });
  assert.ok(!has(strict, /^CDN/));
  assert.match(strict.arch, /cdn UserProfile ttl 60s/);
  assert.ok(messages(strict).some((m) => m.includes("so its CDN isn't drawn")));
});

test('read models can be placed on a store of their own, with replicas and their own cache', { todo: PHASE2 }, () => {
  const a = api();
  const doc = monolith(a);
  assert.ok(has(doc, /^Bergcache/));
  const placed = a.setStore(doc, { label: 'Timelines', readModels: [readModelKey('UserTimeline'), readModelKey('UserProfile')], kind: 'key-value', shard: 'userId', replicas: 1 });
  assert.ok(labels(placed).includes('Timelines') && has(placed, /^Timelines Replica$/));
  const cached = a.setCache(placed, { readModel: readModelKey('UserProfile'), engine: 'redis', ttl: '24h' });
  assert.ok(has(cached, /^Redis/));
  assert.match(cached.arch, /store Timelines \{ readmodels: UserTimeline, UserProfile; kind: key-value; shard: userId; replicas: 1 \}/);
  assert.match(cached.arch, /cache UserProfile redis ttl 24h/);
  assert.ok(!has(a.removeStore(cached, 'timelines'), /^Timelines/));
});

test('arrows follow the data, and pulled ones say so', { todo: PHASE2 }, () => {
  const a = api();
  const state = a.setPersistence(a.baseline(), 'state');
  const relay = nodeOf(state, /^Outbox Relay/);
  const pulls = edgesOf(state).filter((e) => e.to === relay.id);
  assert.ok(pulls.length && pulls.every((e) => e.pull), 'the relay pulls from the database');
  assert.ok(edgesOf(state).some((e) => e.from === relay.id && /Event Bus/.test(nodeOf(state, /Event Bus/).label) && e.to === nodeOf(state, /Event Bus/).id));
  const tw = monolith(a);
  const cache = nodeOf(tw, /^Bergcache/);
  assert.ok(edgesOf(tw).some((e) => e.to === cache.id && e.label === 'query' && /^API/.test(engine.project(tw).nodes.find((x) => x.id === e.from).label)));
});

test('what happens on failure is chosen per operation and marked on the diagram', { todo: PHASE2 }, () => {
  const a = api();
  const doc = micro(a);
  const open = a.setFailure(doc, { kind: 'Q', operation: 'UserTimeline', onFailure: 'fail-open' });
  assert.ok(messages(open).some((m) => m.includes('not when waiting counts as failing') && m.includes('UserTimeline')));
  assert.equal(a.app.setFailure(doc, { kind: 'Q', operation: 'UserTimeline', onFailure: 'fail-open', timeout: 'soon' }).error.code, 'timeout-invalid');
  const timed = a.setFailure(doc, { kind: 'Q', operation: 'UserTimeline', onFailure: 'fail-open', timeout: '200ms' });
  assert.ok(edgesOf(timed).some((e) => /breaker 200ms/.test(e.label)));
  const limited = a.setDeadLetter(a.setFailure(timed, { kind: 'C', operation: 'postTweet', limit: '10 rps per userId' }), 5);
  assert.ok(has(limited, /^Rate Limits/) && has(limited, /^Dead Letter Queue/));
  assert.equal(limited.operations.fallback, null);
  assert.match(limited.arch, /Q: UserTimeline \(\) timeout\(200ms\) fail-open/);
  assert.match(limited.arch, /C: postTweet \(\) limit\(10 rps per userId\)/);
  assert.match(limited.arch, /dead-letter after 5/);
  assert.ok(!messages(limited).some((m) => m.includes('waiting counts')));
  const strict = a.editArch(limited, limited.arch.replace('UserTimeline () timeout', 'UserTimeline (1k rps) -> <100ms p95 | PC/EC timeout'));
  assert.ok(messages(strict).some((m) => m.includes('lets it go on without the real answer')));
  assert.ok(messages(strict).some((m) => m.includes('longer than its response time allows')));
});

// B1 and B2: an event-driven split design has a bus, and its event stores publish to it with no relay.
test('microservices split a model into a gateway and services that own their stores', { skip: archlineOnly('B1, B2, B6 and B16') }, () => {
  const a = api();
  const base = a.setTopology(a.baseline(), 'microservices');
  for (const re of [/^API Gateway/, /^Core Service/, /^Core Event Store/]) assert.ok(has(base, re), String(re));
  const doc = micro(a);
  for (const name of ['TweetFeed', 'UserTimeline', 'UserFollows']) assert.ok(has(doc, new RegExp(`^${name} Service`)) && has(doc, new RegExp(`^${name} Event Store`)), name);
  assert.ok(!has(doc, /^Event Store|^API Server|^Client/));
  const zoned = a.setZones(doc, 3);
  assert.ok(has(zoned, /^API Gateway ×3$/) && has(zoned, /^TweetFeed Service ×3/)); // spec 012 R1
  const back = a.setTopology(zoned, 'monolith');
  assert.ok(has(back, /^API Server ×3$/) && has(back, /^Event Store/) && !has(back, /TweetFeed Service/));
  const state = micro(a, 'twitter-pure');
  const relays = a.importInto(a.style(a.baseline(), 'eda', 'state', 'microservices'), fixture('twitter-pure'), 'twitter-pure');
  assert.equal(count(relays, /Outbox Relay/), 3);
  for (const name of ['TweetFeed', 'UserTimeline', 'UserFollows']) assert.ok(has(relays, new RegExp(`^${name} Outbox Relay`)), name);
  // B6 (spec 002 F7): the Core Service runs sendLikeNotification, which notification-worker calls and no service declares.
  // B16 (#273): it records nothing, so nothing writes its store and the store gets no relay.
  assert.ok(has(relays, /^Core Service/) && !has(relays, /^Core Outbox Relay/) && has(state, /Event Bus/) && !has(state, /Outbox Relay/));
});

test('each service is sized from the load of its own operations', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.importInto(a.setTopology(a.baseline(), 'microservices'), TINDER, 'Tinder');
  const left = a.setOperation(doc, { kind: 'C', operation: 'swipeLeft', scale: '100k rps' });
  assert.match(left.arch, /default \(20 rps\)/);
  const right = a.setOperation(left, { kind: 'C', operation: 'swipeRight', scale: '10k rps' });
  assert.ok(has(right, /^SwipeService ×158/) && labels(right).includes('ProfileService') && has(right, /^API Gateway ×12/));
  assert.equal(a.app.setOperation(right, { kind: 'C', operation: 'swipeRight', scale: 'lots' }).error.code, 'load-invalid');
});

test('consistency decides where queues, caches and replicas go', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.importInto(a.setTopology(a.baseline(), 'microservices'), TINDER, 'Tinder');
  const lag = a.lines(doc, 'default (20 rps)', 'C: swipeLeft (7k rps, burst x3) -> <100ms ack p99 | PA/EL', 'Q: PotentialMatches (30k rps) -> <?ms | PA/EL');
  for (const re of [/^SwipeService ×11–31/, /^SwipeService Queue/, /^PotentialMatches Replica ×2$/]) assert.ok(has(lag, re), String(re)); // spec 012 R2
  assert.ok(messages(lag).some((m) => m.includes('a queue can deliver twice')));
  assert.ok(messages(lag).some((m) => m.includes('Sized from the default (20 rps)') && m.includes('swipeRight')));
  const strict = a.lines(doc, 'C: swipeLeft (7k rps, burst x3) -> <100ms commit p99 | PC/EC', 'Q: PotentialMatches (30k rps) | PC/EC cache');
  assert.ok(!has(strict, /Queue|Replica|Cache/));
  assert.ok(messages(strict).some((m) => m.includes("its cache isn't drawn")));
  const r = a.app.editArch(doc, `${doc.arch}\nQ: swipeLeft (7k rps)\n`);
  assert.match(r.error.message, /swipeLeft is a command; write C: swipeLeft/);
});

test('the outbox relay reads the store as chosen, and only where there is a bus', { todo: PHASE3_B1 }, () => {
  const a = api();
  const cdc = a.setPrimary(a.setPersistence(a.baseline(), 'state'), { target: '', kind: null, shard: null, replicas: 0, relay: 'cdc' });
  assert.match(cdc.arch, /primary \{ relay: cdc \}/);
  assert.match(nodeOf(cdc, /^Outbox Relay/).detail, /relay · CDC on log/);
  const sourced = a.setPersistence(cdc, 'event-sourced');
  assert.ok(!has(sourced, /Outbox Relay/));
  assert.ok(messages(sourced).some((m) => m.includes('has no outbox relay')));
});

test('a cache answers the reads of a read model, and zones copy the read model', { todo: PHASE2 }, () => {
  const a = api();
  const cached = shop(a, 'Q: OrderStatus (100 rps) | PA/EL cache');
  const cache = nodeOf(cached, /^Read Cache/);
  assert.ok(edgesOf(cached).some((e) => e.to === cache.id && e.label === 'query'));
  assert.ok(!has(cached, /Replica/));
  const zoned = shop(a, 'Q: OrderStatus (100 rps) | PA/EL cache\nzones 2');
  assert.ok(has(zoned, /^DB Replica/));
  const replica = nodeOf(zoned, /^OrderStatus Replica/);
  assert.ok(edgesOf(zoned).some((e) => e.to === replica.id && e.label === 'replicate'));
  const loaded = shop(a, 'Q: OrderStatus (30k rps) | PA/EL\nzones 2');
  assert.equal(count(loaded, /^OrderStatus Replica/), 1);
  assert.ok(has(loaded, /^OrderStatus Replica ×2$/)); // spec 012 R2
});

test('serverless runs one function per command, with containers as an exception', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.setTopology(monolith(a), 'serverless');
  for (const name of ['postTweet', 'followUser', 'likeTweet', 'retweet', 'deleteTweet', 'notification-worker']) assert.ok(labels(doc).includes(name), name);
  assert.ok(!has(doc, /^TweetFeed Service/) && has(doc, /^TweetFeed Event Store/));
  const run = a.setRuntime(doc, { target: 'tweetfeed', on: 'containers' });
  assert.ok(has(run, /^TweetFeed Service/) && !has(run, /^likeTweet/) && has(run, /^postTweet/));
  const zoned = a.setZones(run, 3);
  assert.ok(has(zoned, /^TweetFeed Service ×3/));
  assert.equal(count(zoned, /^API Gateway/), 1);
  assert.ok(!has(zoned, /^Load Balancer/));
  assert.match(zoned.arch, /run TweetFeed on containers/);
});

// B3: a unit keeps each member's box and store, inside a unit group.
test('services can share a store or be deployed together', { skip: archlineOnly('B3') }, () => {
  const a = api();
  const doc = micro(a);
  const shared = a.group(doc, 'Social', ['TweetFeed', 'UserTimeline'], 'store');
  for (const re of [/^Social Event Store/, /^TweetFeed Service/, /^UserTimeline Service/, /^UserFollows Event Store/]) assert.ok(has(shared, re), String(re));
  assert.ok(!has(shared, /^TweetFeed Event Store/));
  const ungrouped = a.ungroup(shared, 'social');
  assert.ok(has(ungrouped, /^TweetFeed Event Store/));
  const unit = a.group(ungrouped, 'Social', ['TweetFeed', 'UserTimeline'], 'deployment');
  for (const re of [/^TweetFeed Service/, /^TweetFeed Event Store/, /^UserTimeline Service/, /^UserTimeline Event Store/, /^UserFollows Service/]) assert.ok(has(unit, re), String(re));
  assert.ok(!has(unit, /^Social Service|^Social Event Store/));
  assert.deepEqual(engine.project(unit).groups.filter((g) => g.kind === 'unit').map((g) => g.label), ['Social']);
});

test('a fixed instance count is kept when the load grows, and reset follows the load', { todo: PHASE2 }, () => {
  const a = api();
  const fixed = a.scale(micro(a), serviceKey('TweetFeed'), 2);
  assert.ok(has(fixed, /^TweetFeed Service ×2/));
  const loaded = a.setDefaultLoad(fixed, '1400 rps');
  assert.ok(has(loaded, /^UserFollows Service ×2/) && has(loaded, /^TweetFeed Service ×2/));
  const reset = a.resetScale(loaded, serviceKey('TweetFeed'));
  assert.ok(has(reset, /^TweetFeed Service ×6/));
  assert.match(nodeOf(reset, /^TweetFeed Service/).detail, /4\.2k rps/);
});

// B6 (spec 002 F7): split designs of twitter-pure keep the Core Service for the command notification-worker calls.
test('switching style after an import keeps the model in place of the baseline', { skip: archlineOnly('B6') }, () => {
  const a = api();
  let doc = monolith(a);
  const steps = [['setMode', 'request-response'], ['setPersistence', 'state'], ['setTopology', 'microservices'], ['setMode', 'eda'], ['setPersistence', 'event-sourced'], ['setTopology', 'monolith']];
  for (const [step, value] of steps) {
    doc = a[step](doc, value);
    assert.ok(labels(doc).includes('User') && !has(doc, /^Client/) && has(doc, /^Core /) === (doc.topology !== 'monolith'), value);
  }
});

// B6 (spec 002 Q13): the entry is API Server in both modes.
test('style axes are separate: request-response keeps the event store, state adds a relay to a bus', { skip: archlineOnly('B6') }, () => {
  const a = api();
  const base = a.baseline();
  assert.equal(labels(base).length, 3);
  const t = a.setTarget(base, '99.99');
  assert.ok(has(t, /API Server ×2/)); // spec 012 R1
  const rr = a.setMode(t, 'request-response');
  assert.ok(has(rr, /API Server ×2/) && has(rr, /Event Store/));
  const state = a.setPersistence(rr, 'state');
  assert.ok(has(state, /^Database/) && !has(state, /Event Bus/));
  const eda = a.setMode(state, 'eda');
  assert.ok(has(eda, /Event Bus/) && has(eda, /^Outbox Relay/));
});

test('tenancy decides how stores are split, and warns when tenants would mix', { todo: PHASE2 }, () => {
  const a = api();
  const doc = monolith(a);
  const shared = a.setTenancy(doc, { model: 'shared', field: 'tenantId' });
  assert.match(shared.arch, /tenancy shared by tenantId/);
  assert.ok(messages(shared).some((m) => m.includes('The model shards the store')));
  assert.ok(messages(shared).some((m) => m.includes('can be read without a tenantId') && m.includes('UserTimeline')));
  const byUser = a.setPrimary(a.setTenancy(doc, { model: 'shared', field: 'userId' }), { target: '', kind: null, shard: 'userId', replicas: 0 });
  assert.ok(!messages(byUser).some((m) => m.includes('is spread over every shard')));
  const perTenant = a.setTenancy(byUser, { model: 'per-tenant', field: 'userId' });
  assert.ok(has(perTenant, /^Tenant Catalog/));
  assert.match(nodeOf(perTenant, /^Event Store/).detail, /per tenant/);
  const hybrid = a.setPrimary(a.setTenancy(byUser, { model: 'hybrid', field: 'userId', dedicated: ['Acme', 'Globex Corp'] }), { target: '', kind: null, shard: 'userId', replicas: 1 });
  assert.ok(has(hybrid, /^Dedicated Event Store/) && has(hybrid, /^Dedicated DB Replica/));
  assert.match(hybrid.arch, /tenancy hybrid by userId \{ dedicated: Acme, "Globex Corp" \}/);
  assert.ok(!has(a.setTenancy(hybrid, { model: null }), /^(Dedicated|Tenant)/));
});

const WORKFLOW = `actor Customer { auth: session }
service OrderService { team: orders }
service StockService { team: stock }
service PaymentService { team: payments }

OrderService -> placeOrder(orderId)
  -[default]-> [order-placed { orderId }]

policy ReserveOnOrder = order-placed { orderId }
  -> StockService -> reserveStock(orderId)

StockService -> reserveStock(orderId)
  -[default]-> [stock-reserved { orderId }]

policy ChargeOnStock = stock-reserved { orderId }
  -> PaymentService -> chargeCard(orderId)

PaymentService -> chargeCard(orderId)
  -[default]-> [card-charged { orderId }]

StockService -> releaseStock(orderId)
  -[default]-> [stock-released { orderId }]
`;

test('a chain of commands across services is a workflow that can be orchestrated and undone', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.importInto(a.setTopology(a.baseline(), 'microservices'), WORKFLOW, 'shop');
  const [flow] = engine.project(doc).workflows;
  assert.equal(flow.name, 'placeOrder');
  assert.equal(flow.steps.length, 3);
  assert.equal(flow.steps[2].event, 'stock-reserved');
  assert.ok(messages(doc).some((m) => m.includes('nothing takes back') && m.includes('placeOrder or reserveStock')));
  const undone = a.setUndo(a.setUndo(doc, { command: 'placeOrder', by: 'none' }), { command: 'reserveStock', by: 'releaseStock' });
  const orchestrated = a.setWorkflow(undone, { workflow: 'placeOrder', style: 'orchestrated' });
  assert.ok(has(orchestrated, /^placeOrder Orchestrator/));
  assert.match(orchestrated.arch, /workflow placeOrder orchestrated/);
  assert.match(orchestrated.arch, /undo reserveStock with releaseStock/);
  assert.ok(!messages(orchestrated).some((m) => m.includes('nothing takes back')));
  const mono = a.setTopology(orchestrated, 'monolith');
  assert.ok(!has(mono, /Orchestrator/));
  assert.ok(messages(mono).some((m) => m.includes("doesn't start a chain")));
});
