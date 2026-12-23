// The .arch statements of Dyad's deploy, data, ops and flow modules: each way a line can be wrong gets its own message
// (spec 009, US6 AC4: tests that cover the branches the measure gate counts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArch } from '../src/domain/arch/index.js';
import { api, dsl, view } from './support/archline.js';

const HEAD = 'arch 1\nuses style, deploy, data, ops, flow\nstyle eda event-sourced microservices\n';
// The errors of a text after the head, each as [line, message].
const errors = (...lines) => parseArch(HEAD + lines.join('\n') + '\n').diagnostics.filter((d) => d.severity === 'error').map((d) => [d.source.line - 3, d.message]);
const refused = (lines, message) => {
  const found = errors(...[lines].flat());
  assert.equal(found.length, 1, JSON.stringify(found));
  if (message instanceof RegExp) assert.match(found[0][1], message);
  else assert.equal(found[0][1], message);
};
const accepted = (...lines) => assert.deepEqual(errors(...lines), []);

const RUN = 'run needs a service, unit or worker and what it runs on, such as run TweetFeed on containers or run notification-worker on functions { max: 100 }';
test('run: a target, on and a runtime, and max only for functions, from 1 to 10000', () => {
  for (const line of ['run TweetFeed', 'run TweetFeed at containers', 'run TweetFeed on vms', 'run TweetFeed on containers now']) refused(line, RUN);
  refused('run TweetFeed on functions { min: 1 }', 'run takes max only; "min" is not a key');
  refused('run TweetFeed on containers { max: 5 }', 'max limits functions; containers take scale <service> fixed <count>');
  for (const max of ['0', '10001', 'a', '1, 2']) refused(`run TweetFeed on functions { max: ${max} }`, 'max takes a whole number from 1 to 10000');
  accepted('run TweetFeed on functions { max: 100 }', 'run UserTimeline on containers');
});

const STORE = 'store needs a name and a block, such as store Timelines { readmodels: UserTimeline; kind: key-value }';
test('store: a name, a block and at least one read model, each named once', () => {
  for (const line of ['store Timelines', 'store Timelines Feeds { readmodels: A }']) refused(line, STORE);
  refused('store "!!!" { readmodels: A }', 'A store name has 1 to 40 characters, with at least one letter or digit');
  refused('store Timelines { kind: document }', 'store Timelines needs at least one read model: { readmodels: A, B }');
  accepted('store Timelines { readmodels: A, a; kind: document }');
});

const TENANCY = 'tenancy needs a model (shared, per-tenant, hybrid) and the field that names the tenant, such as tenancy shared by tenantId';
test('tenancy: once, a model, by and a field, and dedicated tenants only when hybrid', () => {
  for (const line of ['tenancy solo by tenantId', 'tenancy shared tenantId', 'tenancy shared by', 'tenancy shared by tenantId now']) refused(line, TENANCY);
  refused('tenancy hybrid by tenantId { other: Acme }', 'tenancy takes dedicated only; "other" is not a key');
  refused('tenancy shared by tenantId { dedicated: Acme }', 'dedicated names the tenants with stores of their own, which only tenancy hybrid has');
  refused(['tenancy shared by tenantId', 'tenancy per-tenant by tenantId'], 'tenancy is already set on line 4');
  accepted('tenancy hybrid by tenantId { dedicated: Acme, Globex }');
});

const DEAD = 'dead-letter takes the number of tries, from 1 to 100: dead-letter after 5';
test('dead-letter: once, after a number of tries from 1 to 100', () => {
  for (const line of ['dead-letter 3', 'dead-letter after 0', 'dead-letter after 101', 'dead-letter after 3 tries', 'dead-letter after x', 'dead-letter after 3 { x: 1 }']) refused(line, DEAD);
  refused(['dead-letter after 3', 'dead-letter after 4'], 'dead-letter is already set on line 4');
  accepted('dead-letter after 5');
});

test('operation lines: a response time, a consistency and options, each read in turn', () => {
  refused('C: postTweet (10 rps) -> soon', 'After -> goes a response time, such as <100ms p99 or <1.5s read p95. Write <?ms while it is undecided');
  for (const slo of ['<100ms commit read p99', '<100ms p99 p95']) refused(`C: postTweet (10 rps) -> ${slo}`, 'A response time takes one measure and one percentile, such as <100ms commit p99');
  refused('Q: UserTimeline (10 rps) -> <100ms commit p99', /is measured at .+, not commit$/);
  refused('C: postTweet (10 rps) | XX', 'After | goes one of PA/EL, PC/EL, PA/EC, PC/EC');
  refused('C: postTweet (10 rps) bogus', /^"bogus" is not an option of a .+\. Options: /);
  refused('C: postTweet (10 rps) timeout', 'timeout needs a value in parentheses');
  refused('C: postTweet (10 rps) fail-open(x)', 'fail-open takes no value');
  refused('C: postTweet (10 rps) timeout(soon)', /^"soon" is not a timeout\. /);
  refused('C: postTweet (10 rps) timeout(2s) timeout(3s)', 'timeout is written twice');
  refused('C: postTweet (10 msg/s)', 'msg/s is for streams (S lines); use rps here');
  accepted('C: postTweet (10 rps) -> <?ms | PA/EL timeout(2s) fail-open', 'Q: UserTimeline (2k rps) -> <50ms p99 | PA/EC');
});

// Stream lines name a read model or an event; one that names neither sizes nothing.
test('S lines: a stream of a read model or of an event is sized, and one of neither is left out', () => {
  const doc = api.lines(api.importInto(api.baseline(), dsl('twitter-pure.dsl'), 'twitter-pure'), 'S: UserTimeline (100 msg/s)', 'S: tweet-created (50 msg/s)', 'S: nothing (5 msg/s)');
  const streams = view(doc).operations.filter((o) => o.kind === 'S');
  assert.deepEqual(streams.map((o) => [o.name, o.key ?? null, o.event ?? null]), [['UserTimeline', 'el:read-model:usertimeline', null], ['tweet-created', null, 'tweet-created']]);
});

// SetFailure rewrites only the failure options of a line and keeps its load, response time, consistency and other options.
test('failure handling keeps the rest of an operation line, and a line with nothing left goes', () => {
  let doc = api.lines(api.importInto(api.baseline(), dsl('twitter-pure.dsl'), 'twitter-pure'), 'C: postTweet (10 rps) -> <200ms p99 | PA/EL idempotent(requestId)');
  const before = doc.arch;
  doc = api.setFailure(doc, { kind: 'C', operation: 'postTweet', onFailure: 'fail-open', timeout: '2s' });
  assert.match(doc.arch, /^C: postTweet \(10 rps\) -> <200ms p99 \| PA\/EL .*timeout\(2s\).*fail-open/m);
  doc = api.setFailure(doc, { kind: 'C', operation: 'likeTweet', onFailure: 'fail-closed' });
  assert.match(doc.arch, /^C: likeTweet \(\) fail-closed$/m);
  doc = api.setFailure(doc, { kind: 'C', operation: 'likeTweet' });
  assert.doesNotMatch(doc.arch, /likeTweet/);
  assert.notEqual(doc.arch, before);
});
