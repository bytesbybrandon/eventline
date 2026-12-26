import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { frontline, frontExtension, countsOf, checkRows, tally } from '../src/index.js';
import { elementsOn, fromLine } from '../src/screens.js';
import { parse, check, fixture, golden, renamed, here } from './helpers.js';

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

// Spec 080 FR-008 and FR-009: what each check looked at, and what of it passes.
const APP = path.join(here, '../../productline/app/src/examples/frontline');
const EVENTLINE = path.join(here, '../../eventline/examples');
const models = [path.join(here, 'fixtures'), APP, EVENTLINE].flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.dsl')).map((f) => path.join(dir, f)));
const totals = (out) => { const c = countsOf(out); return [c.checks_passed, c.checks]; };

test('FR-009: on every model, the checks counted less those that pass are the coverage findings', () => {
  assert.ok(models.length >= 10, `${models.length} models`);
  for (const file of models) {
    const c = countsOf(run(fs.readFileSync(file, 'utf8'), 'm.dsl'));
    assert.equal(c.checks - c.checks_passed, c.coverage, file);
  }
});

test('US2: the tool library passes 18 of 23, and a message written for billing moves 1 of 5 to 2 of 5', () => {
  assert.deepEqual(totals(run(fs.readFileSync(path.join(APP, 'tool-library.dsl'), 'utf8'), 'm.dsl')), [18, 23]);
  assert.deepEqual(totals(run(fixture('billing.dsl'), 'm.dsl')), [1, 5]);
  assert.deepEqual(totals(run(fixture('billing-front.dsl'), 'm.dsl')), [2, 5]);
  assert.deepEqual(totals(run(fixture('twitter-ui.dsl'), 'm.dsl')), [8, 9]);
});

test('FR-008: a name a front fact uses is listed and not counted while the model has it, and counts once it does not', () => {
  const out = run(fixture('billing-front.dsl'), 'm.dsl');
  assert.deepEqual([item(out, 'stale-front-fact').found, item(out, 'stale-front-fact').passed], [[{ command: 'openInvoice', code: 'AMOUNT_INVALID', line: 21 }], undefined]);
  assert.deepEqual(checkRows(out).filter((x) => !x.counted).map((x) => x.rule), ['stale-front-fact']);
  assert.deepEqual(tally([item(run(renamed(), 'm.dsl'), 'stale-front-fact')]), { checks: 1, checks_passed: 0 });
});

test('FR-008: a command only a service starts or only a cli trigger reaches is not something the first check looks at', () => {
  const at = item(run(fixture('flows.dsl'), 'm.dsl'), 'unoffered-command');
  assert.deepEqual(at.passed.map((e) => e.name), ['openTicket', 'closeTicket', 'lockTicket']);
  assert.deepEqual(at.entries.map((e) => e.name), ['mergeTickets']);
  const bot = run('service Bot\nBot -> sweep(x: id)\n  @trigger(type=ui, name="Desk")\n  --[default]--> [swept]\n', 'm.dsl');
  assert.deepEqual([item(bot, 'unoffered-command').passed, item(bot, 'unoffered-command').entries], [[], []]);
});

test('FR-008: what each check counts, and how each passing row reads', () => {
  const ui = (name) => `  @trigger(type=ui, name="${name}")\n`;
  const out = run(`actor Ann
Ann -> pay(x: id)
  @planned
${ui('A')}${ui('B')}  @trigger(type=cli, name="c")
  @front.message(NO="Not now")
  --[late]--> reject NO
  --[default]--> [paid { x }]
readmodel Feed(x: id) = [paid(x)] => { n: text } @query(returns=list)
  @trigger(type=endpoint, name="GET /feed")
readmodel Total(x: id) = [paid(x)] => { n: number } @projection @query(returns=list)
${ui('A')}  @front.empty("Nothing yet")
readmodel Inner(x: id) = [paid(x)] => { n: number } @projection
`, 'm.dsl');
  assert.deepEqual(checkRows(out).map((x) => x.message), [
    'pay (Ann, planned) is started by a person and a screen offers it',
    'Total is shown on a screen',
    'NO on A has a message', 'NO on B has a message',
    'Total on A has empty-state text',
    'the message on pay names NO, which the model has',
  ]);
  assert.deepEqual([totals(out), item(out, 'unshown-read-model').entries.map((e) => e.name)], [[5, 6], ['Feed']]);
});

test('two triggers that put one element on a screen twice give each finding once, and another screen gives its own', () => {
  const ui = (name, part) => `  @trigger(type=ui, name="${name}", part="${part}")\n`;
  const out = run(`actor Ann
Ann -> pay(x: id)
${ui('A', 'Top')}${ui('A', 'Bottom')}${ui('B', 'Top')}  --[late]--> reject LATE
  --[poor]--> reject POOR
  --[default]--> [paid { x }]
readmodel Feed(x: id) = [paid(x)] => { n: text } @query(returns=list)
${ui('C', 'Top')}${ui('C', 'Bottom')}`, 'm.dsl');
  assert.deepEqual(item(out, 'unmessaged-refusal').entries.map((e) => `${e.code} ${e.screen}`), ['LATE A', 'POOR A', 'LATE B', 'POOR B']);
  assert.deepEqual(item(out, 'list-without-empty').entries.map((e) => e.screen), ['C']);
  assert.equal(out.otherGaps.filter((g) => g.id === 'typed-input').length, 2);
  assert.equal(out.screens[0].parts.length, 2, 'the drawn screen keeps both parts');
});

test('two elements that share a name or a line on one screen each keep their findings', () => {
  const pay = (context) => `context ${context} {
  Ann -> pay(x: id)
    @trigger(type=ui, name="A")
    --[late]--> reject LATE
    --[default]--> [paid { x }]
}
`;
  const codes = (text) => item(run(text, 'm.dsl'), 'unmessaged-refusal').entries.map((e) => e.code);
  assert.deepEqual(codes(`actor Ann\n${pay('One')}${pay('Two')}`), ['LATE', 'LATE']);
  const parts = [{ kind: 'command', name: 'a', line: 1 }, { kind: 'command', name: 'b', line: 1 }];
  assert.deepEqual(elementsOn({ parts }, 'command'), parts);
});
