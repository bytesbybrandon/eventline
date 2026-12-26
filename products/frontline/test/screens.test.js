import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { frontline, flowsOf } from '../src/index.js';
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

const tools = (edit = (t) => t) => frontline(edit(fixture('tool-library.dsl')), { parse, check, file: 'tool-library.dsl' });
const rowOn = (out) => out.screens.flatMap((s) => s.parts).filter((p) => p.row).map((p) => [p.name, p.row.list, p.row.gives]);

test('FR-032: the five row buttons of the mock\'s tool library, and likeTweet on the Timeline only', () => {
  assert.deepEqual(rowOn(tools()), [
    ['extendLoan', 'MyLoans', ['reservationId', 'toolId']], ['cancelReservation', 'MyLoans', ['reservationId', 'toolId']],
    ['handOverTool', 'PickupsToday', ['reservationId', 'toolId']], ['returnTool', 'LoansOut', ['reservationId', 'toolId']], ['finishRepair', 'RepairQueue', ['toolId']],
  ]);
  const extend = part(byName(tools(), 'MyLoansPage'), 'extendLoan');
  assert.deepEqual([extend.keyedBy, extend.inputs.map((i) => i.name), extend.gaps], [['reservationId', 'toolId'], ['dueOn'], []], 'a row gives ids only, so the date is typed');
  const out = run('twitter-ui.dsl');
  assert.deepEqual(rowOn(out), [['likeTweet', 'UserTimeline', ['tweetId']]]);
  assert.equal(part(byName(out, 'TweetScreen'), 'likeTweet').row, null);
});

test('FR-032: without exactly one list, an id boundary, or a row to give it, a command stays a form', () => {
  const names = (edit) => rowOn(tools(edit)).map(([name]) => name);
  assert.ok(!names((t) => t.replace('from [LoansOut(dueOn)]', '')).includes('returnTool'), 'two lists have a toolId and it reads neither');
  assert.ok(!names((t) => t.replace('from [LoansOut(dueOn)]', 'from [LoansOut(dueOn), PickupsToday(dueOn)]')).includes('returnTool'), 'it reads both');
  assert.ok(!names((t) => t.replace('finishRepair(toolId: id,', 'finishRepair(toolId: text,')).includes('finishRepair'), 'a boundary with another type');
  assert.ok(!names((t) => t.replace('part="Finish button")', 'part="Finish button") @front.session(toolId)')).includes('finishRepair'), 'the signed-in person gives it');
  assert.ok(!names((t) => t.replace('part="Finish button")', 'part="Finish button") @front.aside')).includes('finishRepair'), 'the author puts it in the side column');
  assert.ok(!names((t) => t.replace('toolId: id, name: text, condition: text', 'name: text, condition: text')).includes('finishRepair'), 'no such field');
});

test('FR-027 to FR-031: cards, side column, filters by the type of the key, and the screens that open a screen', () => {
  const out = tools();
  const catalogue = part(byName(out, 'CataloguePage'), 'ToolCatalogue');
  assert.deepEqual([catalogue.cards, catalogue.opens, catalogue.filters], [true, 'ToolPage', [{ name: 'category', type: 'text', optional: false }]]);
  assert.deepEqual(part(byName(tools((t) => t.replace(' @front.session(memberId)', '')), 'MyLoansPage'), 'MyLoans').filters, [], 'an id is not typed');
  assert.equal(part(byName(tools((t) => t.replace('ToolCatalogue(category: text)', 'ToolCatalogue(category?: text)')), 'CataloguePage'), 'ToolCatalogue').filters[0].optional, true);
  assert.deepEqual(part(byName(out, 'ToolPage'), 'ToolDetails').filters, []);
  assert.deepEqual(byName(out, 'ToolPage').parts.map((p) => p.aside), [false, true]);
  assert.deepEqual(out.screens.filter((s) => s.openedFrom.length).map((s) => [s.name, s.openedFrom]), [['ToolPage', ['CataloguePage']]]);
  const self = tools((t) => t.replace('opens("ToolPage")', 'opens("CataloguePage")'));
  assert.deepEqual(self.screens.filter((s) => s.openedFrom.length), [], 'a list that opens its own screen adds no way back');
  const one = part(byName(tools((t) => t.replace('part="Details")', 'part="Details") @front.cards @front.opens("MyLoansPage")')), 'ToolPage'), 'ToolDetails');
  assert.deepEqual([one.cards, one.opens], [false, null], 'only a list has rows');
});

test('FR-034: what the signed-in person gives is not an input, not a gap, no filter, and not asked for by a flow', () => {
  const out = frontline(fixture('billing.dsl').replace('route="POST /invoices")', 'route="POST /invoices") @front.session(accountId)'), { parse, check, file: 'billing.dsl' });
  const open = part(byName(out, 'InvoicesPage'), 'openInvoice');
  assert.deepEqual([open.inputs.map((i) => i.name), open.gaps, open.keyedBy, open.session], [['amount'], [], [], ['accountId']]);
  assert.ok(!out.otherGaps.some((g) => g.id === 'typed-input'));
  assert.match(out.html, /from the signed-in person: accountId/);
  assert.deepEqual(part(byName(tools((t) => t.replace('part="Queue")', 'part="Queue") @front.session(category)')), 'RepairsPage'), 'RepairQueue').filters, []);
  const flow = (edit) => flowsOf(tools((t) => edit(t.replace('ToolDetails, reserveTool, PickupsToday', 'reserveTool, MemberStanding, PickupsToday').replace(/\bmemberId\b(?=, deposit, pickupOn)/, 'by')))).flatMap((f) => f.stops.flatMap((s) => s.gaps.map((g) => g.text)));
  const asks = 'which MemberStanding to open is not stated: nothing before it gives memberId';
  assert.ok(flow((t) => t).includes(asks));
  assert.ok(!flow((t) => t.replace('=> { lateReturns: number }', '=> { lateReturns: number } @front.session(memberId)')).includes(asks));
});

const two = (reads, more = '') => `system S {}
actor User {}
context A {
  boundary Tool(toolId)
  readmodel Items() = [e*] => { toolId: id } @query(returns=list) @id("a-items")
    @trigger(type=ui, name="P")
  User -> use(toolId: id) in Tool(toolId)
    @trigger(type=ui, name="P")
    from [${reads}]
    --[default]--> [e { toolId }]
}
context B {
  readmodel Items() = [e*] => { toolId: id } @query(returns=list) @id("b-items")
    @trigger(type=ui, name="P")
}
${more}`;

test('FR-032: of two lists with one name, the one read with its context is used', () => {
  const at = (reads) => frontline(two(reads), { parse, check }).screens[0].parts.find((p) => p.name === 'use').row;
  assert.equal(at('A.Items')?.line, 5);
  assert.equal(at('B.Items')?.line, 13);
  assert.equal(at('Items'), null);
});

test('FR-032: a command whose key a record on the screen has acts on that record, not on the rows beside it', () => {
  const replies = 'readmodel Replies(tweetId) = [tweet-created*(tweetId)] => { tweetId, content }\n  @query(returns=list) @trigger(type=ui, name="TweetScreen")\n';
  const out = frontline(`${fixture('twitter-ui.dsl')}\n${replies}`, { parse, check });
  assert.deepEqual(byName(out, 'TweetScreen').parts.filter((p) => p.row), []);
  assert.deepEqual(rowOn(out), [['likeTweet', 'UserTimeline', ['tweetId']]]);
});

test('FR-034: the wireframe names only the session values an element has, on a read model too', () => {
  const html = (names) => tools((t) => t.replace('session(memberId)', `session(${names})`)).html;
  assert.match(html('memberId'), /from the signed-in person: memberId</);
  assert.doesNotMatch(html('membrId'), /from the signed-in person/);
});

test('FR-029: a screen lists each screen that opens it once', () => {
  const both = tools((t) => t.replace('  readmodel ToolDetails(', '  readmodel NewTools() = [tool-added*] => { toolId: id } @query(returns=list)\n    @trigger(type=ui, name="CataloguePage") @front.opens("ToolPage")\n\n  readmodel ToolDetails('));
  assert.deepEqual(byName(both, 'ToolPage').openedFrom, ['CataloguePage']);
});

test('FR-032: with a boundary of two parameters the command stays a form, and the person is asked for both', () => {
  const use = (fields) => frontline(`system S {}\nactor User {}\nboundary Tool(toolId, branchId)\nreadmodel L() = [e*] => { ${fields} }\n  @query(returns=list) @trigger(type=ui, name="P")\nUser -> use(toolId: id, branchId: id) in Tool(toolId, branchId)\n  @trigger(type=ui, name="P")\n  --[default]--> [e { toolId, branchId }]\n`, { parse, check }).screens[0].parts.find((p) => p.name === 'use');
  for (const fields of ['toolId: id', 'toolId: id, branchId: id']) {
    const command = use(fields);
    assert.deepEqual([command.row, command.inputs.map((i) => i.name), command.gaps.map((g) => g.input)], [null, ['toolId', 'branchId'], ['toolId', 'branchId']]);
  }
});

test('FR-034: a value the signed-in person gives is theirs, also when the row has a field of that name', () => {
  const extend = part(byName(tools((t) => t.replace('part="Extend button")', 'part="Extend button") @front.session(reservationId)')), 'MyLoansPage'), 'extendLoan');
  assert.deepEqual([extend.row.gives, extend.keyedBy, extend.session, extend.inputs.map((i) => i.name)], [['toolId'], ['toolId'], ['reservationId'], ['dueOn']]);
});

test('FR-032: a record of the signed-in person does not take a command off the rows', () => {
  const out = frontline(`system S {}\nactor Admin {}\nboundary Member(memberId)\nreadmodel Members() = [e*] => { memberId: id, name: text }\n  @query(returns=list) @trigger(type=ui, name="P")\nreadmodel Mine(memberId: id) = [e(memberId)] => { name: text }\n  @query(returns=one) @trigger(type=ui, name="P") @front.session(memberId)\nAdmin -> suspend(memberId: id) in Member(memberId)\n  @trigger(type=ui, name="P")\n  on [e(memberId)]\n  --[default]--> [e { memberId }]\n`, { parse, check });
  assert.deepEqual(rowOn(out), [['suspend', 'Members', ['memberId']]]);
});

test('FR-029: a list with no fields has no row, so it opens nothing', () => {
  const out = tools((t) => t.replace('toolId: id, name: text, category: text, deposit: number\n', '\n'));
  assert.deepEqual(byName(out, 'ToolPage').openedFrom, []);
});

test('FR-032: a command that adds a row stays a form, and one that acts on a row is on it', () => {
  const inbox = byName(run('flows.dsl'), 'InboxPage');
  const open = part(inbox, 'openTicket');
  assert.deepEqual([open.row, open.inputs.map((i) => i.name), open.gaps.map((g) => g.input)], [null, ['ticketId', 'subject'], ['ticketId']]);
  const close = part(inbox, 'closeTicket');
  assert.deepEqual([close.row.list, close.inputs, close.gaps], ['Inbox', [], []], 'the row has the id, so nobody types it');
});
