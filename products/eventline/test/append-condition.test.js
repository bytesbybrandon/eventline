'use strict';

/* Append conditions and conflict handling on a command (issue #85, specs/016-append-condition). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, ParseError, check, render } = require('../lib');
const Model = require('../lib/model');
const { buildBoard } = require('../lib/diagram/board');

const DECL = 'actor user\nevent swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)';
const ON = 'swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today';
const SWIPE = (ann, on = ON) => `${DECL}\nuser -> swipeRight(swiperId, targetId) ${ann}\n  on [${on}]\n  --[count(today) >= 100]--> reject DAILY_LIMIT\n  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]\n  --[default]--> [swiped-right { swiperId, targetId }]\n`;
const ACCEPT = '@accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")';
const DATING = SWIPE(`@append(#pair) @conflict(retry=3)\n  ${ACCEPT}`);
const BANK = (ann, on = 'deposited*(id)') => `actor alice\nboundary Account(id)\nalice -> deposit(id, amount) in Account(id)\n  --[default]--> [deposited { id, amount }]\nalice -> withdraw(id) in Account(id) ${ann}\n  on [${on}]\n  --[count(deposited) < 1]--> reject EMPTY\n  --[default]--> [withdrawn { id }]\n`;

const cmdOf = (text, i = 0) => parse(text).commands[i];
const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);
const found = (text, rule) => check(parse(text)).filter((f) => f.rule === rule);
const swipeBox = (text) => buildBoard(parse(text)).nodes.find((n) => n.id === 'cmd:swipeRight');
const decides = (text) => buildBoard(parse(text)).edges.filter((e) => e.kind === 'decides').map((e) => e.label);

test('foundational: a command with no @append or @conflict has neither key', () => {
  const c = cmdOf(SWIPE(''));
  assert.ok(!('append' in c) && !('conflict' in c));
  assert.ok(!/"(append|conflict)"/.test(JSON.stringify(parse(SWIPE('')).toJSON().commands)));
});

test('foundational: boundaryEvents and appendCoverage resolve #tag, boundary, alias and event in order', () => {
  const bank = parse(BANK('@append(Account)', 'deposited*(id), withdrawn*(id) as gone'));
  const ev = Model.boundaryEvents(bank);
  assert.deepEqual([...ev.get(Model.boundaryKey(bank.commands[0].boundary))], ['deposited', 'withdrawn']); // keyed by the resolved boundary (#51)
  const w = bank.commands[1];
  assert.equal(Model.appendCoverage(bank.commands[0], ev), null);
  assert.equal(Model.appendCoverage(w, ev).covered.size, 2);
  const c = cmdOf(SWIPE('@append(#pair, today, swiped-right, nope)'));
  const cov = Model.appendCoverage(c, new Map());
  assert.equal(cov.covered.size, 2);
  assert.deepEqual(cov.unknown, ['nope']);
  const dup = cmdOf(SWIPE('@append(today)', 'swiped-right*(#pair: sorted(swiperId, targetId)) as today, swiped-right*(#swiper: swiperId) as today'));
  assert.deepEqual(Model.appendCoverage(dup, new Map()).shared, ['today']);
});

test('US1 US2: the dating decision holds its condition and conflict handling, out of annotations', () => {
  const c = cmdOf(DATING);
  assert.deepEqual(c.append, ['#pair']);
  assert.deepEqual(c.conflict, { action: 'retry', limit: 3 });
  assert.ok(!('append' in c.annotations) && !('conflict' in c.annotations));
  assert.deepEqual(cmdOf(SWIPE('@conflict(fail)')).conflict, { action: 'fail' });
  const json = parse(DATING).toJSON().commands[0];
  assert.deepEqual([json.append, json.conflict], [['#pair'], { action: 'retry', limit: 3 }]);
});

test('US1 US2: misused @append and @conflict are parse errors on the command line', () => {
  for (const a of ['@append', '@append()', '@append(x=1)', '@append(a b)', '@append(a) @append(b)']) fails(SWIPE(a), 3, /@append\(name, \.\.\.\)/);
  for (const a of ['@conflict', '@conflict(retry)', '@conflict(retry=0)', '@conflict(retry=1.5)', '@conflict(fail, retry=3)', '@conflict(later)', '@conflict(wait=1)', '@conflict(fail) @conflict(fail)']) fails(SWIPE(a), 3, /@conflict\(retry=N\).*@conflict\(fail\)/);
});

test('US1: the dating model validates with only the accepted guard-outside-append finding', () => {
  const issues = check(parse(DATING));
  assert.deepEqual(issues.map((i) => [i.rule, i.severity, i.accepted && i.accepted.reason]), [['guard-outside-append', 'warn', 'The daily limit may overshoot by a few swipes']]);
});

test('US3: a written @append states a consistency scope, with reworded messages', () => {
  const plain = 'actor user\nboundary B(id)\nuser -> log(userId)\n  on [request-logged*(userId, window: 60s)]\n  --[default]--> [request-logged { userId }]\n';
  assert.equal(found(plain, 'command-boundary').length, 1);
  assert.match(found(plain, 'command-boundary')[0].message, /a boundary, a tag query or an append condition/);
  assert.deepEqual(found(plain.replace('log(userId)', 'log(userId) @append(request-logged)'), 'command-boundary'), []);
  const none = plain.replace('boundary B(id)\n', '');
  assert.match(found(none, 'boundaries')[0].message, /a boundary, a tag query or an append condition/);
  assert.deepEqual(found(none.replace('log(userId)', 'log(userId) @append(request-logged)'), 'boundaries'), []);
});

test('US3: the default condition covers the whole read, so no guard is reported and no fact is marked', () => {
  for (const text of [SWIPE(''), SWIPE('@conflict(fail)'), BANK(''), BANK('', 'deposited*(id), withdrawn*(id) as gone')]) {
    assert.deepEqual(found(text, 'guard-outside-append'), []);
    assert.ok(!decides(text).some((l) => l.includes('not in append')));
  }
});

test('US1: unknown-append-item counts', () => {
  const nothing = 'actor user\nuser -> go(id) @append(x) @conflict(fail)\n  --[default]--> [went { id }]\n';
  assert.deepEqual(found(nothing, 'unknown-append-item').map((f) => [f.severity, f.line]), [['error', 2]]);
  assert.match(found(nothing, 'unknown-append-item')[0].message, /reads nothing to protect/);
  const plain = 'actor user\nuser -> log(userId) @conflict(retry=2)\n  on [request-logged*(userId)]\n  --[default]--> [request-logged { userId }]\n';
  assert.match(found(plain, 'unknown-append-item')[0].message, /no append condition/);
  assert.equal(found(plain, 'unknown-append-item').length, 1);
  const two = found(SWIPE('@append(#match, nope)'), 'unknown-append-item');
  assert.deepEqual(two.map((f) => f.message.match(/"([^"]+)" in @append/)[1]), ['#match', 'nope']);
  assert.match(two[0].message, /#pair, #swiper, pairSwipes, today, swiped-right/);
  const dup = SWIPE('@append(today)', 'swiped-right*(#pair: sorted(swiperId, targetId)) as today, swiped-right*(#swiper: swiperId) as today');
  assert.match(found(dup, 'unknown-append-item')[0].message, /alias "today".*several facts/);
  assert.deepEqual(found(BANK('@append(Account)'), 'unknown-append-item'), []);
  assert.deepEqual(found(BANK('@append(Account)'), 'guard-outside-append'), []);
});

test('US4: guard-outside-append reports a guard reading a left-out fact', () => {
  const [f, ...rest] = found(SWIPE('@append(#pair)'), 'guard-outside-append');
  assert.equal(rest.length, 0);
  assert.equal(f.severity, 'warn');
  assert.match(f.message, /"count\(today\) >= 100" from "today", which its @append\(#pair\) leaves out/);
  const both = SWIPE('@append(pairSwipes)').replace('count(today) >= 100', 'count(swiped-right) >= 100');
  assert.equal(found(both, 'guard-outside-append').length, 1);
  assert.match(found(both, 'guard-outside-append')[0].message, /from "swiped-right"/);
  assert.deepEqual(found(SWIPE('@append(#pair, today)'), 'guard-outside-append'), []);
});

test('US5: the board notes the condition and marks left-out facts', () => {
  assert.deepEqual(swipeBox(DATING).notes, ['append #pair; retry 3']);
  assert.deepEqual(swipeBox(DATING).refusals, ['rejects DAILY_LIMIT if count(today) >= 100']);
  assert.deepEqual(decides(DATING), ['*, #pair, as pairSwipes; *, #swiper, window 1d, as today, not in append']);
  assert.deepEqual(swipeBox(SWIPE('@conflict(fail)')).notes, ['fail']);
  const noBox = SWIPE('@append(#pair)', `${ON}, audit-logged*(swiperId)`);
  assert.deepEqual(swipeBox(noBox).checks, ['audit-logged* (assumed) (not in append)']);
  for (const fmt of ['mermaid', 'dot']) assert.match(render(parse(DATING), 'eventmodel', fmt), /not in append/);
  assert.match(render(parse(DATING), 'eventmodel', 'mermaid'), /retry 3/); // box notes travel to Mermaid (#145)
});

test('US5: two lines of one command keep their own conditions and notes', () => {
  const text = `${SWIPE('@append(#pair) @conflict(retry=3)')}user -> swipeRight(swiperId, targetId) @append(today)\n  on [swiped-right*(#swiper: swiperId) as today, swiped-right*(#pair: sorted(swiperId, targetId)) as other]\n  --[default]--> [swiped-right { swiperId, targetId }]\n`;
  assert.deepEqual(swipeBox(text).notes, ['append #pair; retry 3', 'append today']);
  assert.deepEqual(decides(text), ['*, #pair, as pairSwipes; *, #swiper, window 1d, as today, not in append; *, #swiper, as today; *, #pair, as other, not in append']);
});

test('US5: models with no annotation draw as before, and examples are unchanged', () => {
  assert.deepEqual(swipeBox(SWIPE('')).notes, []);
  assert.deepEqual(swipeBox(SWIPE('')).refusals, ['rejects DAILY_LIMIT if count(today) >= 100']);
  // the models from before this syntax; the consistency examples use it on purpose
  for (const f of ['billing.dsl', 'payment-webhook.dsl', 'rate-limiter.dsl', 'twitter-pure.dsl']) {
    const m = parse(fs.readFileSync(path.join(__dirname, '..', 'examples', f), 'utf8'));
    assert.ok(!m.commands.some((c) => c.append || c.conflict), f);
    assert.deepEqual(check(m).filter((i) => /append/.test(i.rule)), [], f);
  }
});

test('FR-008: optional-on and the tag query rules keep working beside @append', () => {
  const text = SWIPE('@append(#pair)', 'swiped-right(#pair: sorted(swiperId, targetId)) @optional as pairSwipes, swiped-right*(#match: swiperId) as today');
  assert.match(found(text, 'optional-on')[0].message, /swiped-right\*\(#pair: sorted\(swiperId, targetId\)\)/);
  assert.equal(found(text, 'unknown-tag-query').length, 1);
});

test('FR-012: the highlighter colors @append and @conflict as annotations', () => {
  const TOKEN = new Function(`return ${fs.readFileSync(path.join(__dirname, '..', 'site', 'playground.js'), 'utf8').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  assert.deepEqual('go(a) @append(#pair) @conflict(retry=3)'.match(TOKEN).filter((t) => /^[@#]/.test(t)), ['@append', '#pair', '@conflict']);
});
