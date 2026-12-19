'use strict';

/* --[always]--> [events]: recorded with whichever branch runs (issue #57, specs/006-always-edge). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, ParseError, check, render } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const HEAD = `actor UnauthenticatedUser
boundary Navigator(key)
readmodel ShortUrls(key) = [short-url-created*(key)] => { target }
readmodel Attempts(key) = [navigation-attempted*(key)] => { n: count(navigation-attempted*(key)) }
`;
const CMD = 'UnauthenticatedUser -> navigateTo(key) in Navigator(key)\n  from [ShortUrls(key)]\n';
const ALWAYS = '  --[always]--> [navigation-attempted { key }]\n';
const BRANCHES = ['rateLimited', 'shortUrlExists', '!shortUrlExists'];
const OUTCOME = { rateLimited: 'navigation-blocked', shortUrlExists: 'navigation-succeeded', '!shortUrlExists': 'navigation-failed' };
const branches = (extra = '') => BRANCHES.map((g) => `  --[${g}]--> [${OUTCOME[g]} { key }${extra}]\n`).join('');
const nav = HEAD + CMD + ALWAYS + branches();
const repeated = HEAD + CMD + branches(', navigation-attempted { key }');

const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);

test('US1: an always edge is one group beside the branches, in any form or position', () => {
  const cmd = parse(nav).commands[0];
  assert.equal(cmd.branches.length, 3);
  assert.ok(cmd.branches.every((b) => b.guard !== 'always'));
  assert.deepEqual(cmd.always.emits.map((e) => e.event), ['navigation-attempted']);
  assert.equal(cmd.always.line, 7);
  const short = parse(HEAD + CMD + '  -[always]-> [navigation-attempted { key }]\n' + branches()).commands[0];
  assert.deepEqual(short.always.emits, cmd.always.emits);
  const last = parse(HEAD + CMD + branches() + ALWAYS).commands[0];
  assert.deepEqual(last.always.emits, cmd.always.emits);
  assert.equal(last.branches.length, 3);
  assert.equal(parse('a -> go()\n  --[default]--> [x]').commands[0].always, null);
});

test('US2: misuse of always is a parse error on its line', () => {
  fails('a -> go()\n  --[always]--> [x]\n  --[always]--> [y]\n  --[default]--> [z]', 3, /second always edge/);
  fails('a -> go()\n  --[always]--> [x]', 1, /only an always edge/);
  fails('a -> go()\n  --[always]--> reject NO\n  --[default]--> [z]', 2, /cannot refuse/);
  fails('a -> go()\n  --[always]--> []\n  --[default]--> [z]', 2, /at least one event/);
  fails('a -> go()\n  --[always, x > 1]--> [x]\n  --[default]--> [z]', 2, /stands alone/);
  fails('a -> go()\n  --[!always]--> [x]\n  --[default]--> [z]', 2, /stands alone/);
  fails('event e { id }\ne { id }\n  --[always]--> [x { id }]', 3, /applies to commands/);
  assert.equal(parse('a -> go()\n  --[alwaysOn]--> [x]\n  --[default]--> [z]').commands[0].branches.length, 2, 'a longer word is an ordinary guard');
});

test('US3: checks treat always events as recorded', () => {
  for (const profile of ['core', 'eventmodeling']) {
    const rules = (text) => check(parse(text), { profile }).filter((f) => f.rule !== 'many-events').map((f) => `${f.rule}: ${f.message}`).sort();
    const noMissing = (list) => list.filter((r) => !r.startsWith('missing-default'));
    assert.deepEqual(rules(nav), noMissing(rules(repeated)), `${profile}: same findings as repeating the event in each branch, apart from many-events and missing-default (#185)`);
    assert.ok(!rules(nav).some((r) => /navigation-attempted/.test(r) && /assumed|records|nothing/.test(r)), `${profile}: navigation-attempted counts as recorded`);
  }
  const unsourced = check(parse(HEAD + CMD + '  --[always]--> [navigation-attempted { key, who }]\n' + branches()), { profile: 'eventmodeling' });
  const f = unsourced.find((x) => x.rule === 'unsourced-event-field');
  assert.ok(f && f.line === 7 && /who/.test(f.message), 'unsourced-event-field reports on the always line');
  const refusing = check(parse('a -> go()\n  --[always]--> [x]\n  --[no]--> reject NO\n  --[default]--> reject LATER'));
  assert.ok(refusing.some((x) => x.rule === 'no-events' && /every outcome refuses, so its always events are never recorded/.test(x.message)));
  const noDefault = check(parse(nav));
  assert.ok(!noDefault.some((x) => x.rule === 'missing-default'), 'always works like finally, so no default is needed (#185)');
  const hints = check(parse('event x { id }\na -> go(id)\n  --[always]--> [x { id }]\n  --[default]--> [y { id }]'), { profile: 'eventmodeling' });
  assert.ok(!hints.some((x) => x.rule === 'many-events'), 'many-events ignores always events');
});

test('US3: a scenario may list or omit always events', () => {
  const base = 'a -> go(id)\n  --[always]--> [tried { id }]\n  --[default]--> [done { id }]\n';
  for (const then of ['[tried { id: 1 }, done { id: 1 }]', '[done { id: 1 }]']) {
    const m = parse(`${base}  scenario "works" {\n    when go(1)\n    then ${then}\n  }\n`);
    assert.ok(!check(m, { profile: 'eventmodeling' }).some((x) => x.rule === 'scenario-then-mismatch'), then);
  }
});

test('US4: the board, diagrams and outputs show always events', () => {
  const m = parse(nav);
  const events = [...buildBoard(m).nodes.values()].filter((n) => n.kind === 'event' && n.label === 'navigation-attempted');
  assert.equal(events.length, 1);
  assert.equal(events[0].sub, 'always');
  assert.ok(render(m, 'dataflow', 'mermaid').includes('navigation-attempted'));
  const file = path.join(require('node:os').tmpdir(), `always-${process.pid}.dsl`);
  fs.writeFileSync(file, nav);
  try {
    const r = spawnSync(process.execPath, [path.join(root, 'bin', 'eventline-axi'), 'commands', file], { encoding: 'utf8' });
    assert.match(r.stdout, /navigation-attempted/);
  } finally { fs.unlinkSync(file); }
});

test('US4: both highlighters color always like default', () => {
  assert.match(read('site/playground.js'), /\\b\(\?:default\|always\|reject\)\\b/);
  const clause = JSON.parse(read('../../docs-site/src/code/eventline.tmLanguage.json')).repository.clause.match;
  assert.ok(new RegExp(clause).test('always') && new RegExp(clause).test('default'));
});

/* #185: always works like finally. */
const REFUND = `actor User
User -> requestRefund(orderId, details, requestId: orderId)
  -[details.amount > $50.00]-> [refund-maximum-exceeded { requestId }]
  -[always]-> [refund-requested { requestId, orderId, details }]
`;
const rules185 = (text) => check(parse(text)).filter((f) => ['missing-default', 'always-repeated', 'no-events', 'unknown-return', 'unsourced-return-field'].includes(f.rule));

test('#185 US1: a guarded branch plus always needs no default', () => {
  assert.deepEqual(rules185(REFUND), []);
  assert.deepEqual(rules185(REFUND + '  -[default]-> []\n'), [], 'an empty default gets neither finding');
  const plain = rules185('actor User\nUser -> go(id)\n  -[x]-> [a-done { id }]\n');
  assert.deepEqual(plain.map((f) => [f.rule, f.message, f.line]), [['missing-default', 'Command "User -> go" has no --[default]--> branch', 2]], 'without always, as today');
});

test('#185 US2: a branch that repeats an always event gets always-repeated', () => {
  const twice = rules185(REFUND + '  -[default]-> [refund-requested { requestId, orderId, details }]\n');
  assert.deepEqual(twice.map((f) => [f.severity, f.rule, f.line]), [['warn', 'always-repeated', 5]]);
  assert.equal(twice[0].message, 'Command "User -> requestRefund" records "refund-requested" on its --[default]--> branch and on its --[always]--> edge, so one write records it twice. Remove it from the branch.');
  const guarded = rules185('actor User\nUser -> go(id)\n  -[always]-> [a-seen { id }, b-seen { id }]\n  -[x > 1]-> [a-seen { id }, a-seen { id, n }, b-seen { id }]\n');
  assert.deepEqual(guarded.map((f) => [f.rule, f.line]), [['always-repeated', 4], ['always-repeated', 4]], 'once per branch and event, whatever the fields');
  assert.match(guarded[0].message, /"a-seen" on its --\[x > 1\]--> branch/);
  assert.match(guarded[1].message, /"b-seen"/);
  assert.ok(!check(parse(repeated)).some((f) => f.rule === 'always-repeated'), 'no always edge, no finding');
});

test('#185 US3: every reader counts the no-match case', () => {
  const refuse = 'actor a\nevent e { id }\na -> go(id)\n  @returns(e)\n  --[x]--> reject NO\n  --[always]--> [e { id }]\n';
  assert.deepEqual(rules185(refuse), [], 'refuse if x, else record e');
  const all = rules185('actor a\na -> go(id)\n  --[x]--> reject NO\n  --[default]--> reject LATER\n  --[always]--> [e { id }]\n');
  assert.deepEqual(all.map((f) => f.rule), ['no-events']);
  assert.equal(all[0].message, 'Command "a -> go" never records an event: every outcome refuses, so its always events are never recorded');
  assert.deepEqual(rules185('actor a\na -> go(id)\n  --[x]--> []\n  --[always]--> [e { id }]\n'), [], 'an empty branch records the always events');
  const Model = require('../lib/model');
  const pos = parse('actor a\na -> go(id)\n  @position\n  --[x]--> reject NO\n  --[always]--> [e { id }]\n').commands[0];
  assert.ok(Model.returnsPosition(pos), 'the no-match case returns a position');
  assert.deepEqual(Model.noMatchResponse(pos), { position: true });
  assert.equal(Model.noMatchResponse(parse(nav).commands[0]), null, 'no @returns or @position');
  assert.equal(Model.noMatchResponse(parse('a -> go(id)\n  --[always]--> [e { id }]\n  --[default]--> [f { id }]').commands[0]), null, 'a default always runs');
  const empty = 'actor a\na -> go(id)\n  --[x]--> reject NO\n  --[default]--> []\n';
  assert.match(check(parse(`${empty.replace('go(id)\n', 'go(id)\n  @returns(f)\n')}`)).find((f) => f.rule === 'unknown-return').message, /records nothing, because every outcome refuses or records no event/);
});

test('#185 US3: unsourced-return-field checks the no-match response once', () => {
  const shape = (branches) => `actor a\na -> go(id)\n  @returns(M { id, n } from e)\n${branches}  --[always]--> [e { id }]\n`;
  const noMatch = check(parse(shape('  --[x]--> [e { id, n }]\n'))).filter((f) => f.rule === 'unsourced-return-field');
  assert.deepEqual(noMatch.map((f) => f.message), ['Command "go" returns field "n" of shape "M" from "e", and when no guarded branch matches, the always edge records "e" without it. Record the field, or drop it from the shape.']);
  const viaBranch = check(parse(shape('  --[x]--> [f { id }]\n'))).filter((f) => f.rule === 'unsourced-return-field');
  assert.equal(viaBranch.length, 1, 'the branch finding wins and the no-match one is not repeated');
  assert.match(viaBranch[0].message, /the branch "always"/);
});

test('#185 SC-004: a policy name clashing with an event recorded only on an always edge names that line', () => {
  assert.throws(() => parse('user -> go(id)\n  --[x]--> [a-done { id }]\n  --[always]--> [Ship { id }]\npolicy Ship = x-done { id } -> w -> go(id)'),
    (e) => e instanceof ParseError && e.line === 4 && /^Policy "Ship" has the same name as an event on line 3; give the policy another name/.test(e.message));
});

test('#185: each block decides its own always exemption from missing-default', () => {
  const text = 'actor a\na -> go(id)\n  --[x]--> [e { id }]\n  --[always]--> [f { id }]\na -> go(id)\n  --[y]--> [g { id }]\n';
  assert.deepEqual(rules185(text).map((f) => [f.rule, f.line]), [['missing-default', 5]]);
});
