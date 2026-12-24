// The scenarios of spec 009 Appendix C, run through the Dyad harness on test/fixtures/. Names follow
// test/support/scenarios.js where a scenario still applies; the Requirements (req.*) are gone.
import { serviceKey, readModelKey } from './new-api.js';

const MODES = ['eda', 'request-response'];
const PERSISTENCES = ['event-sourced', 'state'];
const TOPOLOGIES = ['monolith', 'microservices', 'serverless'];
const MODELS = ['twitter-pure', 'payment-webhook', 'rate-limiter', 'contexts', 'service-worker', 'keywords'];
const IMPORT_STYLES = { eda: ['eda', 'event-sourced', 'monolith'], micro: ['eda', 'event-sourced', 'microservices'], 'eda-state.micro': ['eda', 'state', 'microservices'], 'request-response-state.micro': ['request-response', 'state', 'microservices'] };

export function scenarios(api, fixture) {
  const out = {};
  const add = (name, make) => {
    try { out[name] = make(); } catch (e) { throw new Error(`scenario ${name}: ${e.message}`); }
    return out[name];
  };
  // A command the engine turns down is recorded as such.
  const refused = (make) => { try { return make(); } catch (e) { return { failed: e.message }; } };
  const styled = (...style) => api.style(api.baseline(), ...style);
  const model = (name, ...style) => api.importInto(styled(...style), fixture(name), name);

  // 1. The baseline in each of the 12 styles.
  add('baseline', () => api.baseline());
  for (const mode of MODES) add(`baseline.${mode}`, () => api.setMode(api.baseline(), mode));
  for (const m of MODES) for (const p of PERSISTENCES) for (const t of TOPOLOGIES) add(`style.${m}.${p}.${t}`, () => styled(m, p, t));

  // 2. Each example and fixture in four styles.
  for (const f of MODELS) for (const [suffix, style] of Object.entries(IMPORT_STYLES)) add(`import.${f}.${suffix}`, () => model(f, ...style));

  // 3. Serverless, and one service back on containers.
  const tw = out['import.twitter-pure.micro'];
  const twServerless = add('serverless.twitter-pure', () => model('twitter-pure', 'eda', 'event-sourced', 'serverless'));
  add('serverless.twitter-pure.run', () => api.lines(twServerless, 'run TweetFeed on containers'));

  // 4. Two services grouped by group and by unit; the unit scaled and given a primary.
  add('group.twitter-pure.store', () => api.group(tw, 'Social', ['TweetFeed', 'UserTimeline'], 'store'));
  const unit = add('group.twitter-pure.unit', () => api.group(tw, 'Social', ['TweetFeed', 'UserTimeline'], 'deployment'));
  add('group.twitter-pure.unit.scale-primary', () => api.setPrimary(api.scale(unit, 'og:social', 3), { target: 'og:social', kind: 'relational', shard: null, replicas: 2 }));

  // 5. Loads.
  add('load.default', () => api.setDefaultLoad(tw, '800 rps'));
  add('load.lines', () => api.lines(tw, 'C: postTweet (2k rps)', 'Q: UserTimeline (30k rps)'));
  add('load.burst', () => api.lines(tw, 'C: postTweet (2k rps, burst x10) -> <100ms ack p99 | PA/EL'));
  add('load.strict-query', () => api.lines(tw, 'Q: TweetDetails (5k rps) | PC/EC'));
  add('load.stream', () => api.lines(tw, 'S: UserTimeline (100k msg/s)'));

  // 6. A fixed count stays under a higher default load; reset, it follows the load.
  const fixed = add('scale.fixed-under-load', () => api.setDefaultLoad(api.scale(tw, serviceKey('TweetFeed'), 2), '2k rps'));
  add('scale.reset', () => api.resetScale(fixed, serviceKey('TweetFeed')));

  // 7. Availability target and zones, on the baseline and twitter-pure, and a primary with replicas.
  for (const [name, doc] of [['baseline', out.baseline], ['twitter-pure', tw]]) {
    add(`target.99.99.${name}`, () => api.setTarget(doc, '99.99%'));
    add(`target.99.999.${name}`, () => api.setTarget(doc, '99.999%'));
    add(`zones.3.${name}`, () => api.setZones(doc, 3));
  }
  add('target.99.99.twitter-pure.replicas', () => api.setTarget(api.setPrimary(tw, { target: serviceKey('TweetFeed'), kind: 'relational', shard: 'tweetId', replicas: 2 }), '99.99%'));

  // 8. Data: stores, relays, caches, a CDN, tenancy.
  add('data.store', () => api.setStore(tw, { label: 'FeedReads', readModels: [readModelKey('UserTimeline'), readModelKey('TweetDetails')], kind: 'key-value', shard: 'userId', replicas: 2 }));
  const twState = out['import.twitter-pure.eda-state.micro'];
  for (const relay of ['polling', 'cdc']) add(`data.relay.${relay}`, () => api.setPrimary(twState, { target: serviceKey('TweetFeed'), kind: 'relational', shard: null, replicas: 0, relay }));
  for (const engine of ['redis', 'memcache', 'bergcache', 'cache', 'none']) add(`data.cache.${engine}`, () => api.setCache(tw, { readModel: readModelKey('UserProfile'), engine, ttl: engine === 'none' ? null : '5m' }));
  add('data.cdn', () => api.lines(tw, 'cdn UserProfile ttl 60s hit 80%'));
  for (const tenancy of ['shared', 'per-tenant', 'hybrid']) add(`data.tenancy.${tenancy}`, () => api.setTenancy(tw, { model: tenancy, field: 'userId', dedicated: ['Acme'] }));

  // 9. Flow over the three contexts: workflow styles, undo, dead letters, failure handling.
  const ctx = out['import.contexts.micro'];
  for (const style of ['choreographed', 'orchestrated']) add(`flow.workflow.${style}`, () => api.setWorkflow(ctx, { workflow: 'placeOrder', style }));
  add('flow.undo', () => api.setUndo(ctx, { command: 'placeOrder', by: 'capturePayment' }));
  add('flow.undo.none', () => api.setUndo(ctx, { command: 'shipParcel', by: 'none' }));
  add('flow.dead-letter', () => api.setDeadLetter(ctx, 3));
  add('flow.failure', () => api.setFailure(api.setFailure(ctx, { kind: 'C', operation: 'placeOrder', onFailure: 'fail-closed', timeout: '2s', limit: '100 rps per orderId' }), { kind: 'Q', operation: 'OrderStatus', onFailure: 'degrades', degradesTo: 'the last known state', timeout: '500ms' }));

  // 10. @arch.cache and @arch.shard from the model, and .arch lines that win over them.
  add('annotations.lines-win', () => api.lines(tw, 'cache UserTimeline redis ttl 1m', 'primary TweetFeed { kind: document; shard: none; replicas: 0 }'));

  // 11. #id references in each statement kind, and a rename the ids survive.
  const withIds = fixture('twitter-pure')
    .replace('@arch.cache(bergcache, ttl=24h)', '@arch.cache(bergcache, ttl=24h) @id(user-profile)')
    .replace('boundary TweetFeed(tweetId) @arch.shard(tweetId)', 'boundary TweetFeed(tweetId) @arch.shard(tweetId) @id(feed)');
  const ids = add('ids.each-kind', () => api.lines(api.importInto(styled('eda', 'event-sourced', 'microservices'), withIds, 'twitter-ids'),
    'Q: #user-profile (1k rps)', 'cdn #user-profile ttl 60s', 'cache #user-profile redis', 'scale #feed fixed 2', 'primary #feed { kind: relational; replicas: 1 }', 'cache #no-such-view redis'));
  add('ids.renamed', () => api.update(ids, withIds.replace('readmodel UserProfile(userId)', 'readmodel AccountProfile(userId)'), 'twitter-ids'));

  // 12. Model updates: identical, keeping positions, orphaning a grouping, and bringing it back.
  add('update.same', () => api.update(ctx, fixture('contexts'), 'contexts'));
  add('update.keeps-work', () => api.update(api.move(api.scale(ctx, serviceKey('Orders'), 4), serviceKey('Orders'), { x: 40, y: 60 }), fixture('contexts-shrunk'), 'contexts'));
  add('update.orphan', () => api.update(api.group(ctx, 'Everything', ['Orders', 'Payments', 'Shipping'], 'store'), fixture('contexts-shrunk'), 'contexts'));
  const oneLeft = add('update.one-left', () => api.update(api.group(ctx, 'Back', ['Payments', 'Shipping'], 'store'), fixture('contexts-shrunk'), 'contexts'));
  add('update.back', () => api.update(oneLeft, fixture('contexts'), 'contexts'));

  // 13. .arch edits, and a uses line without deploy before a ScaleService (#228).
  add('arch.edit', () => api.editArch(ctx, `${ctx.arch.trimEnd()}\n// placed by hand\nunit Shop { services: Orders, Payments }\nscale Shop fixed 2\n`));
  add('arch.style-by-command', () => api.setPersistence(api.baseline(), 'state'));
  add('arch.no-deploy.scale', () => refused(() => api.scale(api.editArch(ctx, ctx.arch.replace(/^uses .*$/m, 'uses style')), serviceKey('Orders'), 3)));

  // 14. The same names in two contexts.
  add('same-names.micro', () => model('same-names', 'eda', 'event-sourced', 'microservices'));
  add('same-names.eda', () => model('same-names', 'eda', 'event-sourced', 'monolith'));

  // 15. Every command once, so the timeline holds each entry.
  add('commands.all', () => everyCommand(api, ctx, fixture));
  return out;
}

function everyCommand(api, ctx, fixture) {
  const steps = [
    (d) => api.update(d, fixture('contexts-shrunk'), 'contexts'),
    (d) => api.update(d, fixture('contexts'), 'contexts'),
    (d) => api.setMode(d, 'request-response'),
    (d) => api.setPersistence(d, 'state'),
    (d) => api.setTopology(d, 'serverless'),
    (d) => api.setTopology(d, 'microservices'),
    (d) => api.group(d, 'Fulfilment', ['Payments', 'Shipping'], 'deployment'),
    (d) => api.scale(d, 'og:fulfilment', 3),
    (d) => api.resetScale(d, 'og:fulfilment'),
    (d) => api.ungroup(d, 'fulfilment'),
    (d) => api.setRuntime(d, { target: 'orders', on: 'functions' }),
    (d) => api.setStore(d, { label: 'Reads', readModels: [readModelKey('OrderStatus', d)], kind: 'document', shard: 'orderId', replicas: 1 }),
    (d) => api.removeStore(d, 'reads'),
    (d) => api.setPrimary(d, { target: serviceKey('Payments'), kind: 'relational', shard: 'orderId', replicas: 1, relay: 'cdc' }),
    (d) => api.setCache(d, { readModel: readModelKey('OrderStatus', d), engine: 'redis', ttl: '30s' }),
    (d) => api.setCdn(d, { readModel: readModelKey('OrderStatus', d), on: true, ttl: '60s' }),
    (d) => api.setTenancy(d, { model: 'shared', field: 'orderId' }),
    (d) => api.setDefaultLoad(d, '500 rps'),
    (d) => api.setTarget(d, '99.99%'),
    (d) => api.setZones(d, 2),
    (d) => api.setResponseTime(d, '200ms p99'),
    (d) => api.setOperation(d, { kind: 'C', operation: 'placeOrder', scale: '1k rps', consistency: 'PC/EC' }),
    (d) => api.setFailure(d, { kind: 'C', operation: 'capturePayment', onFailure: 'fail-open', timeout: '1s' }),
    (d) => api.setDeadLetter(d, 5),
    (d) => api.setWorkflow(d, { workflow: 'placeOrder', style: 'orchestrated' }),
    (d) => api.setUndo(d, { command: 'placeOrder', by: 'none' }),
    (d) => api.editArch(d, `${d.arch.trimEnd()}\n// the last step\n`),
  ];
  return steps.reduce((d, step) => step(d), ctx);
}
