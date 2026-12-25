import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { frontline } from '../src/index.js';
import { parse, check, fixture, here, FIXTURES } from './helpers.js';

const run = (name) => frontline(fixture(name), { parse, check, file: name });
const byName = (out, name) => out.screens.find((s) => s.name === name);
const part = (screen, name) => screen.parts.find((p) => p.name === name);

test('billing: InvoicesPage is the one stated screen, as contract 1.5 draws it', () => {
  const out = run('billing.dsl');
  assert.deepEqual(out.screens.filter((s) => s.stated).map((s) => s.name), ['InvoicesPage']);
  const page = byName(out, 'InvoicesPage');
  assert.deepEqual(page.actors, [{ name: 'Customer', line: 9 }]);
  const open = part(page, 'openInvoice');
  assert.equal(open.label, 'Open button · POST /invoices');
  assert.deepEqual(open.inputs, [{ name: 'accountId', type: 'id', optional: false }, { name: 'amount', type: 'number', optional: false }]);
  assert.deepEqual(open.refusals, [{ code: 'AMOUNT_INVALID', reason: 'the amount is not positive', line: 21, message: null, messageLine: null }]);
  assert.deepEqual(open.success, { text: 'nothing shown: no @returns, no read model here', line: 22 });
  assert.deepEqual(open.gaps, [{ text: 'accountId typed by the person: nothing on screen supplies it', line: 19, input: 'accountId' }]);
  assert.deepEqual([open.line, open.endLine], [19, 22]);
});

test('billing: two suggested screens with their keys, planned tag, gaps and copy lines', () => {
  const out = run('billing.dsl');
  assert.deepEqual(out.screens.filter((s) => !s.stated).map((s) => s.name), ['InvoiceStatusScreen', 'OverdueInvoicesScreen']);
  const status = byName(out, 'InvoiceStatusScreen');
  assert.deepEqual(status.actors.map((a) => a.name), ['Admin']);
  const view = part(status, 'InvoiceStatus');
  assert.deepEqual(view.fields, [{ name: 'state', type: 'text' }]);
  assert.deepEqual(view.gaps.map((g) => g.text), ['one, list or page not stated']);
  const refund = part(status, 'refundInvoice');
  assert.equal(refund.planned, true);
  assert.deepEqual(refund.keyedBy, ['invoiceId']);
  assert.deepEqual(refund.inputs.map((i) => i.name), ['amount']);
  assert.deepEqual(refund.refusals.map((r) => [r.code, r.reason, r.message]), [['ALREADY_REFUNDED', 'the invoice was refunded before', null]]);
  assert.equal(refund.success, null);
  assert.deepEqual(status.copy, ['@trigger(type=ui, name="InvoiceStatusScreen", part="InvoiceStatus")', '@trigger(type=ui, name="InvoiceStatusScreen", part="refundInvoice")']);
  const overdue = byName(out, 'OverdueInvoicesScreen');
  assert.deepEqual(overdue.parts.map((p) => p.name), ['OverdueInvoices'], 'openInvoice has a ui trigger, so it is not suggested anywhere');
  assert.deepEqual(overdue.parts[0].fields, [{ name: 'invoiceId', type: 'id' }, { name: 'daysLate', type: 'number' }]);
  assert.deepEqual(overdue.parts[0].gaps.map((g) => g.text), ['one, list or page not stated', 'also read by a timer policy (:34): meant for people?']);
  assert.deepEqual(overdue.gaps.map((g) => g.text), ['who reads it not stated']);
  assert.deepEqual(overdue.copy, ['@trigger(type=ui, name="OverdueInvoicesScreen", part="OverdueInvoices")']);
});

test('billing: the commands a worker or policy runs get no screen', () => {
  assert.deepEqual(run('billing.dsl').noScreen, [
    { name: 'sendReminder', by: 'reminder-sender, every 1 hours', line: 33, endLine: 35 },
    { name: 'sendInvoiceEmail', by: 'mailer', line: 43, endLine: 44 },
  ]);
});

test('twitter-pure: the five suggested screens of contract 1.3', () => {
  const out = run('twitter-pure.dsl');
  assert.deepEqual(out.screens.map((s) => [s.name, s.stated, s.parts.map((p) => p.name)]), [
    ['UserTimelineScreen', false, ['UserTimeline']],
    ['TweetDetailsScreen', false, ['TweetDetails', 'likeTweet', 'retweet', 'deleteTweet']],
    ['UserProfileScreen', false, ['UserProfile']],
    ['PostTweetScreen', false, ['postTweet']],
    ['FollowUserScreen', false, ['followUser']],
  ]);
  assert.deepEqual(part(byName(out, 'TweetDetailsScreen'), 'retweet').keyedBy, ['tweetId']);
  assert.deepEqual(part(byName(out, 'PostTweetScreen'), 'postTweet').inputs, [{ name: 'content', type: null, optional: false }, { name: 'media', type: null, optional: true }]);
  assert.deepEqual(out.noScreen.map((n) => n.name), ['sendLikeNotification']);
});

test('twitter-ui: likeTweet on two screens, and the Timeline a page that can lag', () => {
  const out = run('twitter-ui.dsl');
  assert.deepEqual(out.screens.map((s) => s.name), ['HomeScreen', 'TweetScreen', 'ProfileScreen']);
  assert.ok(part(byName(out, 'HomeScreen'), 'likeTweet') && part(byName(out, 'TweetScreen'), 'likeTweet'));
  const timeline = part(byName(out, 'HomeScreen'), 'UserTimeline');
  assert.deepEqual([timeline.returns, timeline.async, timeline.empty, timeline.label], ['page', true, null, 'Timeline']);
  assert.equal(part(byName(out, 'TweetScreen'), 'TweetDetails').returns, 'one');
  assert.deepEqual(byName(out, 'HomeScreen').actors.map((a) => a.name), ['User']);
});

test('a command reached only by an endpoint gets no screen, and a @projection read model no suggestion', () => {
  const text = 'actor User {}\nUser -> c(a)\n  @trigger(type=endpoint, name="POST /c")\n  --[default]--> [e { a }]\nreadmodel V(a) = [e(a)] => { a }\n  @projection\n';
  const out = frontline(text, { parse, check, file: 'm.dsl' });
  assert.deepEqual(out.screens, []);
  assert.deepEqual(out.noScreen, [{ name: 'c', by: 'endpoint', line: 2, endLine: 4 }]);
});

test('the stated screen names are the distinct ui trigger names eventline-axi triggers prints (SC-005)', () => {
  const bin = createRequire(import.meta.url).resolve('eventline-axi/package.json').replace(/package\.json$/, 'bin/eventline-axi');
  for (const name of FIXTURES) {
    const listing = execFileSync(process.execPath, [bin, 'triggers', path.join(here, 'fixtures', name)], { encoding: 'utf8' });
    const names = [...new Set(listing.split('\n').slice(1).map((l) => l.trim().split(',')).filter((c) => c[2] === 'ui').map((c) => c[0]))];
    assert.deepEqual(run(name).screens.filter((s) => s.stated).map((s) => s.name).sort(), names.sort(), name);
  }
});

test('the fixtures are the contract\'s worked examples, byte for byte (FR-010)', () => {
  const examples = path.join(here, '..', '..', '..', 'specs', '068-frontline', 'examples');
  for (const name of FIXTURES) assert.equal(fixture(name), fs.readFileSync(path.join(examples, name), 'utf8'), name);
});

test('a command with @returns, or on a screen with a read model, has no success gap', () => {
  const text = 'actor User {}\nUser -> c(a)\n  @trigger(type=ui, name="S")\n  @returns(V { a } from e)\n  --[x]--> reject NO\n  --[default]--> [e { a }]\nreadmodel V(a) = [e(a)] => { a }\n';
  const out = frontline(text, { parse, check, file: 'm.dsl' });
  assert.equal(part(byName(out, 'S'), 'c').success, null);
});

test('each suggested screen says who uses it: the actors of its commands, or who reads it not stated (owner, 2026-12-25)', () => {
  const header = run('twitter-pure.dsl').report.split('\n')[0];
  assert.equal(header, 'frontline twitter-pure.dsl: 0 stated screens, 5 suggested (UserTimelineScreen, who reads it not stated; TweetDetailsScreen, used by: User; UserProfileScreen, who reads it not stated; PostTweetScreen, used by: User; FollowUserScreen, used by: User)');
  const page = run('twitter-pure.dsl').html;
  assert.ok(page.includes('TweetDetailsScreen <small>suggested, used by: User</small>'));
  assert.ok(page.includes('UserTimelineScreen <small>suggested, who reads it not stated</small>'));
});

// fix/frontline-scaling: actors and the readers of a read model come from indexes built once per model, with a find's answers.
test('actorOf and readersOf answer as a scan would, the first actor of a name winning and a policy listed once', async () => {
  const { actorOf, readersOf } = await import('../src/screens.js');
  const a = { name: 'User', line: 1 }, b = { name: 'user', line: 2 };
  const p = { from: [{ name: 'Feed' }, { name: 'Feed' }], trigger: { schedule: 'every 1h' } }, q = {};
  const model = { actors: [a, b], policies: [p, q] };
  assert.equal(actorOf(model, 'USER'), a);
  assert.equal(actorOf(model, 'Admin'), null);
  assert.deepEqual(readersOf(model, { name: 'Feed' }), [{ policy: p, timer: true }]);
  assert.deepEqual(readersOf(model, { name: 'Other' }), []);
  assert.equal(actorOf({}, 'User'), null);
  assert.deepEqual(readersOf({}, { name: 'Feed' }), []);
});
