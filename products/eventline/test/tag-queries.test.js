'use strict';

/* Tag queries in on [...] (issue #84, specs/015-tag-queries). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, ParseError, check, render } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');

const DECL = 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)';
const CMD = (on, head = 'user -> swipeRight(swiperId, targetId)') => `${head}\n  on [${on}]\n  --[count(today) >= 100]--> reject DAILY_LIMIT\n  --[default]--> [swiped-right { swiperId, targetId }]`;
const ON = 'swiped-right*(#pair: sorted(swiperId, targetId)), swiped-right*(#swiper: swiperId, window: 1d) as today';
const DATING = `actor user\n${DECL}\n${CMD(ON)}\n`;
const UNTAGGED = `actor user\n${DECL}\n${CMD('swiped-right*(swiperId, window: 1d) as today')}\n`;

const onOf = (text) => parse(text).commands[0].on;
const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);
const found = (text, rule) => check(parse(text)).filter((f) => f.rule === rule);

test('foundational: a fact with no tag query has no tags key', () => {
  for (const f of onOf(UNTAGGED)) assert.ok(!('tags' in f));
  assert.equal(onOf(UNTAGGED)[0].args, 'swiperId, window: 1d');
  assert.ok(!JSON.stringify(parse(UNTAGGED).toJSON().commands).includes('"tags"'));
});

test('US1: the dating decision reads two tag queries', () => {
  const [pair, swiper] = onOf(DATING);
  assert.deepEqual(pair, { name: 'swiped-right', wildcard: true, args: '', tags: [{ name: 'pair', expr: 'sorted(swiperId, targetId)', fields: ['swiperId', 'targetId'] }] });
  assert.deepEqual(swiper.tags, [{ name: 'swiper', expr: 'swiperId', fields: ['swiperId'] }]);
  assert.equal(swiper.args, 'window: 1d');
  assert.equal(swiper.alias, 'today');
});

test('US1: tags mix with plain arguments in any order, and the rest keeps written order', () => {
  const [f] = onOf(`${DECL}\n${CMD('swiped-right*(targetId, #swiper: swiperId, window: 1d,  #pair : sorted( targetId ,swiperId, targetId)) as today')}\n`);
  assert.equal(f.args, 'targetId, window: 1d');
  assert.deepEqual(f.tags.map((t) => t.name), ['swiper', 'pair']);
  assert.deepEqual(f.tags[1], { name: 'pair', expr: 'sorted(targetId, swiperId, targetId)', fields: ['targetId', 'swiperId'] });
});

test('US1: a misused tag query is a parse error on the command line', () => {
  const at = (on) => `${DECL}\n${CMD(on)}\n`;
  fails(at('swiped-right*(#pair)'), 2, /no value/);
  fails(at('swiped-right*(# pair: swiperId)'), 2, /not a tag name/);
  fails(at('swiped-right*(#1a: swiperId)'), 2, /not a tag name/);
  fails(at('swiped-right*(#window: swiperId)'), 2, /window is reserved/);
  fails(at('swiped-right*(#pair: concat(a, b))'), 2, /one field or sorted/);
  fails(at('swiped-right*(#pair: sorted(a))'), 2, /one field or sorted/);
  fails(at('swiped-right*(#pair: a, #pair: b)'), 2, /queried twice/);
});

test('US1: a tag query outside a command on [...] is a parse error on its statement line', () => {
  const only = /only in a command's on \[\.\.\.\]/;
  fails(`${DECL}\nreadmodel Swipes(u) = [swiped-right*(#swiper: u)] => { n }\n`, 2, only);
  fails(`${DECL}\nreadmodel V(u) = [swiped-right*(u)] => { n }\nuser -> go(u)\n  from [V(#swiper: u)]\n  --[default]--> [swiped-right { swiperId, targetId }]\n`, 3, only);
  fails(`${DECL}\nreadmodel V(u) = [swiped-right*(u)] => { n }\nevery 1 hours\n  from [V(#swiper: swiperId)]\n  -> bot -> go(swiperId)\n`, 3, only);
});

test('US2: a tag query is a stated consistency boundary', () => {
  assert.deepEqual(found(DATING, 'boundaries'), []);
  assert.equal(found(UNTAGGED, 'boundaries').length, 1);
  assert.match(found(UNTAGGED, 'boundaries')[0].message, /a boundary, a tag query or an append condition/);
  const withB = (on, head) => `actor user\nboundary Swiper(swiperId)\n${DECL}\n${CMD(on, head)}\n`;
  assert.deepEqual(found(withB(ON), 'command-boundary'), []);
  const plain = found(withB('swiped-right*(swiperId) as today'), 'command-boundary');
  assert.equal(plain.length, 1);
  assert.match(plain[0].message, /a tag query/);
  const both = withB(ON, 'user -> swipeRight(swiperId, targetId) in Swiper(swiperId)');
  assert.deepEqual(check(parse(both)).filter((f) => /boundar|tag-query/.test(f.rule)), []);
});

test('US3: unknown-tag-query names the declared tags, or asks to declare the event', () => {
  const unknown = found(`${DECL}\n${CMD('swiped-right*(#match: swiperId, #pair: sorted(swiperId, targetId)) as today')}\n`, 'unknown-tag-query');
  assert.equal(unknown.length, 1);
  assert.equal(unknown[0].severity, 'warn');
  assert.equal(unknown[0].line, 2);
  assert.match(unknown[0].message, /"match".*"swiped-right".*pair, swiper/);
  const undeclared = found(`${CMD('swipe-seen*(#a: swiperId, #b: targetId) as today')}\n`, 'unknown-tag-query');
  assert.equal(undeclared.length, 1);
  assert.match(undeclared[0].message, /declare it/i);
  assert.deepEqual(found(DATING, 'unknown-tag-query'), []);
});

test('US3: unsourced-tag-query counts only params, in arguments and annotation keys', () => {
  const text = [
    'boundary Swiper(boundKey)',
    'readmodel V(x) = [swiped-right*(x)] => { fromView }',
    DECL,
    'user -> swipeRight(swiperId, targetId?) in Swiper(boundKey) @dedupe(limit)',
    '  on [swiped-right*(#pair: sorted(otherId, today, fromView, targetId)) as today, swiped-right*(#swiper: boundKey), swiped-right*(#pair: sorted(limit, swiperId))]',
    '  from [V(swiperId)]',
    '  --[default]--> [swiped-right { swiperId, targetId }]',
  ].join('\n');
  const out = found(text, 'unsourced-tag-query');
  assert.deepEqual(out.map((f) => /reads "(\w+)"/.exec(f.message)[1]), ['otherId', 'today', 'fromView']);
  assert.ok(out.every((f) => f.line === 4 && f.severity === 'warn'));
  assert.deepEqual(found(DATING, 'unsourced-tag-query'), []);
});

test('US3: the optional-on suggestion keeps the tags', () => {
  const [f] = found(`${DECL}\n${CMD('swiped-right(#pair: sorted(swiperId, targetId), window: 1d) @optional as today')}\n`, 'optional-on');
  assert.match(f.message, /read swiped-right\*\(#pair: sorted\(swiperId, targetId\), window: 1d\)/);
});

test('US4: the board labels each decides-from arrow with the queried tags, and adds no group', () => {
  const b = buildBoard(parse(DATING));
  const e = b.edges.find((x) => x.kind === 'decides');
  assert.equal(e.label, '*, #pair; *, #swiper, window 1d, as today');
  assert.equal(b.groups.length, 0);
});

test('US4: parse JSON carries commands[].on[].tags', () => {
  const j = JSON.parse(JSON.stringify(parse(DATING).toJSON()));
  assert.equal(j.commands[0].on[1].tags[0].name, 'swiper');
});

test('US4: Mermaid escapes # in labels', () => {
  const mmd = render(parse(DATING), 'eventmodel', 'mermaid');
  assert.ok(mmd.includes('*, #35;pair; *, #35;swiper, window 1d, as today'), mmd);
  assert.ok(!/[^&]#pair/.test(mmd.replace(/#35;pair/g, '')));
});

test('edge: a # inside a plain argument is not a tag query, and an event with no tags names none', () => {
  const [f] = onOf(`${DECL}\n${CMD('swiped-right*(note: "#x") as today')}\n`);
  assert.ok(!('tags' in f));
  assert.equal(f.args, 'note: "#x"');
  const none = found(`event swiped-right { swiperId, targetId }\n${CMD('swiped-right*(#swiper: swiperId) as today')}\n`, 'unknown-tag-query');
  assert.equal(none.length, 1);
  assert.match(none[0].message, /declares no tags/);
});
