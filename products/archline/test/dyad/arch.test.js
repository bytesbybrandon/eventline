// Phase 0 tests of spec 009 (Appendix D arch-text, id-references, availability and "Suggested new tests": text; target test/arch.test.js, edit-arch, change-style), written to Dyad's engine at e073b39. They are todo on archline's engine until the
// phase named in each, and run as real tests on Dyad's through scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, parse, todo, archlineOnly, fixture, labels, count, messages } from '../support/dyad-engine.js';
import { dyadApi, serviceKey, readModelKey } from '../support/new-api.js';

const PHASE2 = todo('phase 2');
const api = () => dyadApi(engine, parse);
const micro = (a, name = 'twitter-pure') => a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), fixture(name), name);
const monolith = (a, name = 'twitter-pure') => a.importInto(a.baseline(), fixture(name), name);

test('parseArch(DEFAULT_ARCH) has no diagnostics', { todo: PHASE2 }, () => {
  assert.deepEqual(engine.parseArch(engine.DEFAULT_ARCH).diagnostics, []);
});

test('the text and the style commands edit each other', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.setTopology(a.baseline(), 'microservices');
  assert.match(doc.arch, /style eda event-sourced microservices/);
  const edited = a.editArch(doc, doc.arch.replace('style eda event-sourced microservices', 'style request-response state monolith'));
  assert.deepEqual([edited.mode, edited.persistence, edited.topology], ['request-response', 'state', 'monolith']);
  const r = a.app.editArch(edited, `${edited.arch}stile eda\n`);
  assert.equal(r.error.code, 'arch-invalid');
  assert.match(r.error.message, /"stile" is not an archline statement/);
});

test('an edit from a command keeps comments and the lines around it', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.editArch(a.baseline(), 'arch 1\nuses style, deploy, data, ops, flow\n\n// chosen with the team\nstyle eda event-sourced monolith\ntarget 99.9%\n// end\n');
  const changed = a.setPersistence(doc, 'state');
  assert.equal(changed.arch, 'arch 1\nuses style, deploy, data, ops, flow\n\n// chosen with the team\nstyle eda state monolith\ntarget 99.9%\n// end\n');
});

// B3: a unit keeps each member's box, and its count applies to each.
test('units and fixed counts written as text shape the microservices', { skip: archlineOnly('B3') }, () => {
  const a = api();
  const doc = a.lines(micro(a), 'unit Social { services: TweetFeed, UserTimeline }', 'scale Social fixed 2');
  for (const name of ['TweetFeed', 'UserTimeline']) assert.ok(labels(doc).some((l) => l === `${name} Service ×2`), name);
  assert.equal(count(doc, /^Social Service/), 0);
  const ghosts = a.lines(doc, 'group Pair { services: UserFollows, Ghost1 }', 'scale Ghost2 fixed 2', 'primary Ghost3 { replicas: 1 }', 'cache Ghost4 redis', 'C: ghost5 (1k rps)');
  const warnings = messages(ghosts, 'warn');
  for (const name of ['Ghost1', 'Ghost2', 'Ghost3', 'Ghost4', 'ghost5']) assert.equal(warnings.filter((m) => m.includes(`${name} is n`)).length, 1, name);
  assert.deepEqual(messages(ghosts, 'error'), []);
  const ungrouped = a.ungroup(doc, 'social');
  assert.doesNotMatch(ungrouped.arch, /unit Social|scale Social/);
  assert.ok(labels(ungrouped).some((l) => /^TweetFeed Service/.test(l)));
});

// B3: the unit groups its members, which keep their boxes.
test('a text without the deploy module still takes a count or a unit (#228)', { skip: archlineOnly('B3') }, () => {
  const a = api();
  const styleOnly = a.editArch(micro(a), 'arch 1\nuses style\n\nstyle eda event-sourced microservices\n');
  const scaled = a.scale(styleOnly, serviceKey('TweetFeed'), 2);
  assert.ok(labels(scaled).some((l) => /^TweetFeed Service ×2/.test(l)));
  assert.ok(engine.decodeDocument(engine.encodeDocument(scaled), { parse }).ok);
  const unit = a.group(styleOnly, 'Social', ['TweetFeed', 'UserTimeline'], 'deployment');
  assert.deepEqual(engine.project(unit).groups.filter((g) => g.kind === 'unit').map((g) => g.label), ['Social']);
  assert.ok(engine.decodeDocument(engine.encodeDocument(unit), { parse }).ok);
});

test('fixed counts, replicas and timeouts are held against the target, zones and response time', { todo: PHASE2 }, () => {
  const a = api();
  const base = ['arch 1', 'style eda event-sourced microservices', 'zones 3', 'scale TweetFeed fixed 2', 'primary TweetFeed { replicas: 2 }'];
  const doc = a.editArch(micro(a), base.join('\n'));
  assert.ok(messages(doc).some((m) => m.includes('TweetFeed is fixed at 2, but zones 3 needs at least 3, one in each zone')));
  const l = labels(doc);
  for (const re of [/^TweetFeed Service ×2/, /^UserFollows Service ×3/, /^TweetFeed DB Replica ×2$/, /^UserFollows DB Replica$/]) assert.ok(l.some((x) => re.test(x)), String(re));
  // Spec 012 R2: a store's copies are one DB Replica node, whether its primary line or zones add them.
  assert.equal(count(doc, /^TweetFeed DB Replica/), 1);
  const timed = a.editArch(doc, [...base, 'default (20 rps) -> <100ms p99', 'Q: UserTimeline () timeout(200ms) fail-open'].join('\n'));
  assert.ok(labels(timed).some((x) => /^UserFollows Service ×3/.test(x)));
  assert.ok(messages(timed).some((m) => m.includes('longer than its response time allows (<100ms p99)')));
  assert.match(a.setDefaultLoad(timed, '50 rps').arch, /default \(50 rps\) -> <100ms p99/);
});

const withIds = (text) => text.replace('@arch.cache(bergcache, ttl=24h)', '@arch.cache(bergcache, ttl=24h) @id(user-profile)');

test('a line that names an element by #id keeps working when eventline renames it', { todo: PHASE2 }, () => {
  const a = api();
  const text = withIds(fixture('twitter-pure'));
  const imported = a.importInto(a.baseline(), text, 'TwitterAPI');
  const doc = a.setCdn(imported, { readModel: readModelKey('UserProfile', imported), on: true, ttl: '60s' });
  assert.match(doc.arch, /cdn #user-profile ttl 60s/);
  assert.ok(labels(doc).some((l) => /^CDN/.test(l)));
  const renamed = a.update(doc, text.replace('readmodel UserProfile(userId)', 'readmodel AccountProfile(userId)'), 'TwitterAPI');
  assert.ok(labels(renamed).some((l) => /^AccountProfile/.test(l)));
  assert.ok(labels(renamed).some((l) => /^CDN/.test(l)));
  assert.ok(renamed.cdn[readModelKey('AccountProfile', renamed)]);
  const unknown = a.lines(renamed, 'cache #no-such-view redis');
  assert.equal(messages(unknown, 'warn').filter((m) => m.includes('#no-such-view is not a read model')).length, 1);
  assert.deepEqual(messages(unknown, 'error'), []);
});

test('#id works in each statement kind', { todo: PHASE2 }, () => {
  const a = api();
  const text = withIds(fixture('twitter-pure')).replace('boundary TweetFeed(tweetId) @arch.shard(tweetId)', 'boundary TweetFeed(tweetId) @arch.shard(tweetId) @id(feed)');
  const ided = a.lines(a.importInto(a.style(a.baseline(), 'eda', 'event-sourced', 'microservices'), text, 'twitter-pure'), 'Q: #user-profile (1k rps)', 'cdn #user-profile ttl 60s', 'cache #user-profile redis', 'scale #feed fixed 2', 'primary #feed { kind: relational; replicas: 1 }');
  assert.deepEqual(messages(ided, 'warn'), []);
  assert.ok(ided.cdn[readModelKey('UserProfile', ided)]);
  assert.equal(ided.caches[readModelKey('UserProfile', ided)].engine, 'redis');
  // Spec 011: the service is keyed by the boundary's @id.
  const feed = 'el:microservice:#feed';
  assert.equal(ided.scaling[feed], 2);
  assert.equal(ided.primaries[feed].replicas, 1);
});

test('SetCache on an element with an id writes #id and finds a line written by name', { todo: PHASE2 }, () => {
  const a = api();
  const doc = a.lines(a.importInto(a.baseline(), withIds(fixture('twitter-pure')), 'TwitterAPI'), 'cache UserProfile memcache');
  const set = a.setCache(doc, { readModel: readModelKey('UserProfile', doc), engine: 'redis', ttl: '5m' });
  assert.match(set.arch, /cache #user-profile redis ttl 5m/);
  assert.doesNotMatch(set.arch, /cache UserProfile/);
});
