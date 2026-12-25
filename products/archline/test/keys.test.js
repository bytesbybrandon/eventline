// Spec 009 B9 (FR-019): an element with an eventline @id is keyed by it, so a rename keeps its node and position.
import test from 'node:test';
import assert from 'node:assert/strict';
import { api, app, draftOf, view, dsl, must } from './support/archline.js';
import { parseArch, archReferences } from '../src/index.js';

const withId = dsl('twitter-pure.dsl').replace('@arch.cache(bergcache, ttl=24h)', '@arch.cache(bergcache, ttl=24h) @id(user-profile)');

test('B9: a renamed read model with an @id keeps its node id, position and #id lines', () => {
  const doc = api.importInto(api.baseline(), withId, 't');
  const rm = view(doc).nodes.find((n) => n.label === 'UserProfile');
  assert.equal(rm.id, 'el:read-model:#user-profile');
  const renamed = api.update(api.move(doc, rm.id, { x: 10, y: 20 }), withId.replace('readmodel UserProfile(userId)', 'readmodel AccountProfile(userId)'), 't');
  assert.equal(view(renamed).nodes.find((n) => n.label === 'AccountProfile').id, rm.id);
  assert.deepEqual(renamed.positions[rm.id], { x: 10, y: 20 });
  assert.equal(api.lines(renamed, 'cache #user-profile redis').caches[rm.id].engine, 'redis');
});

test('B9: without an @id the key is the name', () => {
  assert(view(api.importInto(api.baseline(), dsl('twitter-pure.dsl'), 't')).nodes.some((n) => n.id === 'el:read-model:userprofile'));
});

// Spec 011 (#266): services, workers and actors with an eventline @id are keyed by it, so a rename keeps the node, its
// position and its .arch lines; scale, run, group, unit and primary take #id and the current name alike.
const ordersId = dsl('contexts.dsl').replace('context Orders {', 'context Orders @id(orders) {');
const salesId = ordersId.replace('context Orders @id(orders)', 'context Sales @id(orders)');
const micro = () => api.importInto(api.style(api.baseline(), 'eda', 'event-sourced', 'microservices'), ordersId, 'shop');
const orders = 'el:microservice:#orders';
// The warnings about names the model doesn't have.
const unknown = (doc) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.map((d) => d.message).filter((m) => /is not a|is neither/.test(m));

test('011 US1: a context with an @id keys its microservice and node by it', () => {
  const doc = micro();
  assert.deepEqual(doc.draft.services.filter((s) => s.label === 'Orders').map((s) => s.key), [orders]);
  assert(view(doc).nodes.some((n) => n.id === orders));
});

test('011 US1: a renamed service keeps its node id, position and its scale, unit and primary lines', () => {
  const doc = api.move(api.lines(micro(), 'scale #orders fixed 3', 'unit Shop { services: #orders, Payments }', 'primary #orders { kind: relational; replicas: 1 }'), orders, { x: 10, y: 20 });
  const renamed = api.update(doc, salesId, 'shop');
  for (const d of [doc, renamed]) {
    assert.equal(d.scaling[orders], 3);
    assert(d.groupings.find((g) => g.id === 'shop').services.includes(orders));
    assert.equal(d.primaries[orders].replicas, 1);
  }
  assert.deepEqual(renamed.positions[orders], { x: 10, y: 20 });
  assert.match(view(renamed).nodes.find((n) => n.id === orders).label, /^Sales/);
  assert.deepEqual(unknown(renamed), []);
});

test('011 US1: a run line by #id applies to an id-keyed service and survives its rename', () => {
  const run = api.lines(micro(), 'run #orders on functions');
  assert.equal(run.compute['#orders'].on, 'functions');
  const renamed = api.update(run, salesId, 'shop');
  assert.equal(renamed.compute['#orders'].on, 'functions');
  const functions = (d) => view(d).nodes.filter((n) => n.kind === 'function').length;
  assert(functions(renamed) > functions(api.update(micro(), salesId, 'shop')));
});

test('011 FR-005: the current name reaches the same keys as #id on every line kind', () => {
  const byName = api.lines(micro(), 'scale Orders fixed 3', 'run Orders on functions', 'group Pair { services: Orders, Shipping }', 'primary Orders { kind: document }');
  assert.equal(byName.scaling[orders], 3);
  assert.equal(byName.compute['#orders'].on, 'functions');
  assert(byName.groupings.find((g) => g.id === 'pair').services.includes(orders));
  assert.equal(byName.primaries[orders].kind, 'document');
  const byId = api.lines(micro(), 'group Pair { services: #orders, Shipping }');
  assert.deepEqual(byId.groupings, byName.groupings);
});

test('011 US1: the commands write #id for an id-keyed service and remove its lines again', () => {
  const scaled = api.scale(micro(), orders, 4);
  assert.match(scaled.arch, /^scale #orders fixed 4$/m);
  assert.equal(scaled.scaling[orders], 4);
  assert.doesNotMatch(api.resetScale(scaled, orders).arch, /scale #orders/);
  const unit = api.lines(scaled, 'unit Shop { services: #orders, Payments }');
  assert.doesNotMatch(api.ungroup(unit, 'shop').arch, /unit Shop|scale Shop/);
  const run = must(app.setRuntime(micro(), { target: '#orders', on: 'functions' }));
  assert.match(run.arch, /^run #orders on functions$/m);
  assert.doesNotMatch(must(app.setRuntime(run, { target: '#orders', on: 'containers' })).arch, /run #orders/);
});

const roles = `system Roles { }

worker Sweeper @id(sweeper)
actor Customer { auth: session } @id(customer)
service Mailer { kind: internal } @id(mailer)

Customer -> placeOrder(orderId: id)
  --[default]--> [order-placed { orderId }]

order-placed { orderId }
  -> Sweeper -> archiveOrder(orderId)

order-placed { orderId }
  -> Mailer -> sendMail(orderId)
`;

test('011 US2: workers, actors and declared services with an @id are keyed by it, each once', () => {
  const keys = draftOf(roles, 'roles').draft.nodes.map((n) => n.key);
  for (const k of ['el:worker:#sweeper', 'el:actor:#customer', 'el:service:#mailer']) assert.equal(keys.filter((x) => x === k).length, 1, k);
  assert(!keys.some((k) => /^el:(worker|actor|service):(sweeper|customer|mailer)$/.test(k)), keys.join(' '));
});

test('011 US2: a renamed worker and actor keep their positions, and run #id still applies', () => {
  const doc = api.move(api.move(api.lines(api.importInto(api.baseline(), roles, 'roles'), 'run #sweeper on functions'), 'el:worker:#sweeper', { x: 1, y: 2 }), 'el:actor:#customer', { x: 3, y: 4 });
  const renamed = api.update(doc, roles.replaceAll('Sweeper', 'Janitor').replaceAll('Customer', 'Buyer'), 'roles');
  assert.deepEqual(renamed.positions, doc.positions);
  assert.equal(renamed.compute['#sweeper'].on, 'functions');
  assert.equal(view(renamed).nodes.find((n) => n.id === 'el:worker:#sweeper').compute, 'functions');
  assert(view(renamed).nodes.some((n) => n.id === 'el:actor:#customer' && n.label === 'Buyer'));
  assert.deepEqual(unknown(renamed), []);
});

test('011 US3: without an @id the keys are the names', () => {
  const doc = api.importInto(api.style(api.baseline(), 'eda', 'event-sourced', 'microservices'), dsl('contexts.dsl'), 'shop');
  assert(doc.draft.services.some((s) => s.key === 'el:microservice:orders'));
  assert(doc.draft.nodes.some((n) => n.key === 'el:actor:customer'));
  assert.equal(api.lines(doc, 'run Orders on functions').compute.orders.on, 'functions');
});

// Every check that compares a key from a name with a draft key reads the draft's ids (spec 011 FR-002), so a model with
// ids gives the findings the same model without them gives.
const findings = (doc) => parseArch(doc.arch, archReferences(doc.draft)).diagnostics.map((d) => d.message);
const same = (plain, ided, ...lines) => {
  const want = findings(api.lines(plain, ...lines));
  assert.deepEqual(findings(api.lines(ided, ...lines)), want);
  return want;
};
const split = (text, name) => api.importInto(api.style(api.baseline(), 'eda', 'event-sourced', 'microservices'), text, name);

test('011 FR-002: groups, workflows and load checks find the same with ids as without', () => {
  const allIds = dsl('contexts.dsl').replace('context Orders {', 'context Orders @id(orders) {').replace('context Payments {', 'context Payments @id(payments) {').replace('context Shipping {', 'context Shipping @id(shipping) {');
  const [plain, ided] = [split(dsl('contexts.dsl'), 'shop'), split(allIds, 'shop')];
  const grouped = same(plain, ided, 'group All { services: Orders, Payments, Shipping }', 'C: placeOrder (5k rps)', 'scale Orders fixed 1');
  // One store for all three: no step crosses services.
  assert(!grouped.some((m) => /workflow/.test(m)) && grouped.some((m) => /fixed at 1/.test(m)), grouped.join('\n'));
  const unit = same(plain, ided, 'unit Ship { services: Shipping, Payments }', 'C: capturePayment (5k rps)', 'scale Ship fixed 1');
  assert(unit.some((m) => /Ship is fixed at 1/.test(m)), unit.join('\n'));
});

test('011 FR-002: the tenancy check sees a primary line by #id', () => {
  const tw = dsl('twitter-pure.dsl');
  const want = same(split(tw, 't'), split(tw.replace('boundary TweetFeed(tweetId) @arch.shard(tweetId)', 'boundary TweetFeed(tweetId) @arch.shard(tweetId) @id(feed)'), 't'), 'tenancy shared by userId', 'primary TweetFeed { shard: userId }');
  assert(!want.some((m) => /shards TweetFeed/.test(m)), want.join('\n'));
});

test('011 D3: names in .arch ignore case, as service names do', () => {
  assert.equal(api.lines(micro(), 'scale orders fixed 3').scaling[orders], 3);
});

test('011 D9: an @id written on two elements of different names keys neither, and a line by it names nothing', () => {
  const dup = dsl('contexts.dsl').replace('context Orders {', 'context Orders @id(dup) {').replace('context Payments {', 'context Payments @id(dup) {')
    .replace('=> { state: text }', '=> { state: text } @id(status)').replace('boundary Parcel(orderId)', 'boundary Parcel(orderId) @id(status)');
  const doc = split(dup, 'shop');
  assert.deepEqual(doc.draft.services.map((s) => s.key).sort(), ['el:microservice:orders', 'el:microservice:payments', 'el:microservice:shipping']);
  assert(doc.draft.nodes.some((n) => n.key === 'el:read-model:orders.orderstatus'));
  assert.deepEqual(doc.draft.ids, []);
  assert.equal(findings(api.lines(doc, 'scale #dup fixed 2')).filter((m) => m.includes('#dup is neither')).length, 1);
});

test('011 D9: an @id on read models of one name in two contexts keys neither', () => {
  const text = dsl('same-names.dsl').replace(/(readmodel Order\([^\n]*)/g, '$1 @id(ord)');
  assert.equal((text.match(/@id\(ord\)/g) || []).length, 2);
  const draft = draftOf(text, 'same').draft;
  assert.deepEqual(draft.readModels.filter((r) => r.name === 'Order').map((r) => r.key).sort(), ['el:read-model:billing.order', 'el:read-model:sales.order']);
  assert.deepEqual(draft.ids.filter((x) => x.id === 'ord'), []);
});
