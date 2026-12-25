import test from 'node:test';
import assert from 'node:assert/strict';
import { frontline, frontExtension } from '../src/index.js';
import { fromLine } from '../src/screens.js';
import { parse, check, fixture, golden, renamed } from './helpers.js';

const run = (text, file) => frontline(text, { parse, check, file, out: file.replace(/\.dsl$/, '.frontline.html') });
const item = (out, id) => out.coverage.find((i) => i.id === id);

test('billing: the printed report is contract 1.5, word for word', () => {
  assert.equal(run(fixture('billing.dsl'), 'billing.dsl').report, golden('billing.txt'));
});

test('billing-front: the message clears check 3 and eventline sees the front namespace as checked', () => {
  const out = run(fixture('billing-front.dsl'), 'billing-front.dsl');
  assert.equal(out.report, golden('billing-front.txt'));
  assert.deepEqual(item(out, 'unmessaged-refusal').entries, []);
  assert.ok(!out.findings.some((f) => f.rule === 'unchecked-namespace'));
  const refusal = out.screens[0].parts[0].refusals[0];
  assert.deepEqual([refusal.message, refusal.messageLine, refusal.line], ['Enter an amount above zero', 21, 22]);
});

test('demo 6.2 steps 3 and 4: a renamed code makes the message stale and the new code unmessaged', () => {
  const lines = run(renamed(), 'billing-front.dsl').report.split('\n');
  assert.ok(lines.includes('3. A refusal code with no message: AMOUNT_NOT_POSITIVE on InvoicesPage (billing-front.dsl:22).'));
  assert.ok(lines.includes('5. A screen element that names something the model no longer has: the message on openInvoice names AMOUNT_INVALID, which the model no longer has (billing-front.dsl:21).'));
});

test('twitter-ui: check 4 reports the Timeline page with no empty-state text, and @front.empty clears it', () => {
  const text = fixture('twitter-ui.dsl');
  assert.deepEqual(item(run(text, 'twitter-ui.dsl'), 'list-without-empty').entries, [{ name: 'UserTimeline', screen: 'HomeScreen', line: 18 }]);
  const written = text.replace('@query(returns=page) @update(async)', '@query(returns=page) @update(async) @front.empty("No tweets yet")');
  assert.deepEqual(item(run(written, 'twitter-ui.dsl'), 'list-without-empty').entries, []);
});

test('check 2 says meant for people when a read model has @query and no screen', () => {
  const out = run('readmodel V(a) = [e(a)] => { a }\n  @query(returns=one)\n', 'm.dsl');
  assert.match(out.report, /2\. A read model meant for people that no screen shows: V \(m\.dsl:1\)\./);
});

test('the rule findings check() returns cite the policy lines, as the rules have no model text', () => {
  const found = check(parse(fixture('billing.dsl')), { extensions: [frontExtension(null, { file: 'billing.dsl' })] })
    .filter((f) => f.namespace === 'front').map((f) => [f.rule, f.message, f.line]);
  assert.deepEqual(found, [
    ['unoffered-command', 'refundInvoice (Admin, planned) is started by a person and no screen offers it', 24],
    ['unshown-read-model', 'cannot tell whether InvoiceStatus is meant for people: it has no trigger, @query or @projection', 29],
    ['unshown-read-model', 'cannot tell whether OverdueInvoices is meant for people: it has no trigger, @query or @projection; also read by a timer policy (billing.dsl:33-35)', 31],
    ['unmessaged-refusal', 'AMOUNT_INVALID on InvoicesPage has no message', 21],
  ]);
});

test('a policy\'s from line is found in the text, skipping comments, else the policy\'s own line', () => {
  const policy = { line: 2, endLine: 4 };
  assert.equal(fromLine(policy, 'V', 'x\nevery 1 hours // V here is a comment\n  from [V(a)]\n  -> w -> c(a)'), 3);
  assert.equal(fromLine(policy, 'V', 'x\nevery 1 hours\n  from [W(a)]\n'), 2);
  assert.equal(fromLine(policy, 'V', undefined), 2);
});

test('spec 073 FR-005: an accepted finding prints with its reason, in the report and on the page', () => {
  const out = frontline(fixture('accepted.dsl'), { parse, check, file: 'accepted.dsl' });
  const line = 'unknown-return: ';
  const printed = out.report.split('\n').find((l) => l.startsWith(`- ${line}`));
  assert.match(printed, / \(accepted: closed comes later\) \(accepted\.dsl:2\)$/);
  assert.ok(out.html.includes('(accepted: closed comes later)'));
});
