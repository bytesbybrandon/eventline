'use strict';

/* @tags on event declarations (issue #83, specs/012-event-tags). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, ParseError, check, render } = require('../lib');

const bin = path.join(__dirname, '..', 'bin', 'eventline-axi');
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });

const DECL = 'event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)';
const CMD = 'user -> swipeRight(swiperId, targetId)\n  --[default]--> [swiped-right { swiperId, targetId }]';
const DATING = `${DECL}\n${CMD}\n`;
const PLAIN = `event swiped-right { swiperId, targetId }\n${CMD}\n`;

const tagsOf = (text, name = 'swiped-right') => parse(text).declarations.find((d) => d.name === name).tags;
const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);
const found = (text, rule, profile) => check(parse(text), profile ? { profile } : {}).filter((f) => f.rule === rule);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventline-dcb-'));
const write = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };

test('foundational: an untagged model has no tags or annotations keys, and event name @other is a bare declaration with annotations', () => {
  const m = parse(PLAIN);
  assert.deepEqual(Object.keys(m.declarations[0]).sort(), ['context', 'fields', 'line', 'name']);
  assert.deepEqual(Object.keys(m.toJSON().events[0].declared).sort(), ['context', 'fields', 'line']);
  // #154: a bare declaration takes any annotation, not only @tags
  assert.deepEqual(parse('event cart-abandoned @note("x")').declarations[0].annotations.note._, ['x']);
});

test('US1: a declaration carries its tags as { name, expr, fields }', () => {
  assert.deepEqual(tagsOf(DATING), [
    { name: 'pair', expr: 'sorted(swiperId, targetId)', fields: ['swiperId', 'targetId'] },
    { name: 'swiper', expr: 'swiperId', fields: ['swiperId'] },
  ]);
  assert.deepEqual(parse(DATING).toJSON().events.find((e) => e.name === 'swiped-right').declared.tags, tagsOf(DATING));
});

test('US1: shorthand, next line, other annotations, field names and odd values', () => {
  assert.deepEqual(tagsOf('event swiped-right { swiperId } @tags(swiperId)'), [{ name: 'swiperId', expr: 'swiperId', fields: ['swiperId'] }]);
  assert.deepEqual(tagsOf('event swiped-right { swiperId, targetId }\n  @tags(pair: sorted(swiperId, targetId), swiper: swiperId)'), tagsOf(DATING));
  const noted = parse('event swiped-right { swiperId } @note("who swiped") @tags(swiper: swiperId)').declarations[0];
  assert.deepEqual(noted.tags, [{ name: 'swiper', expr: 'swiperId', fields: ['swiperId'] }]);
  assert.deepEqual(noted.annotations, { note: { _: ['who swiped'] } });
  assert.deepEqual(parse('event swiped-right { swiperId } @tags(swiper: swiperId) @note("who swiped")').declarations[0].tags, noted.tags);
  assert.deepEqual(tagsOf('event swiped-right { a } @tags(p: sorted( a ,  matchId , a ))'), [{ name: 'p', expr: 'sorted(a, matchId, a)', fields: ['a', 'matchId'] }]);
});

test('US1: tag misuse fails on the declaration line', () => {
  const at2 = (tags) => `actor user\nevent swiped-right { a, b } ${tags}`;
  fails(at2('@tags(pair: a, pair: b)'), 2, /named once/);
  fails(at2('@tags(window: a)'), 2, /window.*reserved/);
  fails(at2('@tags(k: concat(a, b))'), 2, /sorted/);
  fails(at2('@tags(k: sorted(a))'), 2, /sorted/);
  fails(at2('@tags(k: a.b)'), 2, /sorted/);
  fails(at2('@tags(my-tag: a)'), 2, /tag name/);
  fails(at2('@tags()'), 2, /empty/);
  fails(at2('@tags(a) @tags(b)'), 2, /once/);
  fails(at2('@tags(k=a)'), 2, /name: value/);
  fails('actor user\nevent cart-abandoned @tags(cart: cartId)', 2, /field list/);
  fails('actor user\nevent cart-abandoned\n  @tags(cart: cartId)', 2, /field list/);
});

test('US2: unsourced-tag-value, once per tag and missing name, in every profile', () => {
  const text = `event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, matchId), other: x)\n${CMD}\n`;
  const issues = found(text, 'unsourced-tag-value');
  assert.deepEqual(issues.map((i) => [i.severity, i.line, i.message]), [
    ['warn', 1, 'Tag "pair" on event "swiped-right" reads "matchId", which the event\'s field list does not have. Add it to the fields or change the tag.'],
    ['warn', 1, 'Tag "other" on event "swiped-right" reads "x", which the event\'s field list does not have. Add it to the fields or change the tag.'],
  ]);
  assert.equal(found(`event e-happened { a } @tags(k: sorted(m, n))\n`, 'unsourced-tag-value').length, 2);
  for (const profile of ['core', 'workshop', 'eventmodeling', 'slicerm']) assert.equal(found(text, 'unsourced-tag-value', profile).length, 2, profile);
  assert.deepEqual(found(DATING, 'unsourced-tag-value'), []);
  // a field only a recording computes does not count
  const computed = 'event swiped-right { swiperId } @tags(day: swipedAt)\nuser -> swipe(swiperId)\n  --[default]--> [swiped-right { swiperId, swipedAt: clock.wall() }]\n';
  assert.equal(found(computed, 'unsourced-tag-value').length, 1);
});

test('US3: parse and events show tags only when some event has tags', () => {
  const tagged = write('dating.dsl', `boundary Pair(pair)\n${DATING}policy-happened { x } -> w -> go(x)\n`);
  const plain = write('plain.dsl', `boundary Pair(pair)\n${PLAIN}policy-happened { x } -> w -> go(x)\n`);
  const joined = 'pair: sorted(swiperId, targetId), swiper: swiperId';
  const ev = JSON.parse(run('events', tagged, '-f', 'json').stdout);
  assert.equal(ev.find((e) => e.name === 'swiped-right').tags, joined);
  assert.equal(ev.find((e) => e.name === 'policy-happened').tags, '');
  assert.match(run('events', tagged).stdout, /events\[\d+\]\{name,emittedBy,consumedBy,declared,tags\}/);
  assert.match(run('events', tagged, '-f', 'text').stdout, /pair: sorted\(swiperId, targetId\), swiper: swiperId/);
  for (const f of ['toon', 'text', 'json']) assert.doesNotMatch(run('events', plain, '-f', f).stdout, /tags/, f);
  const out = run('parse', tagged).stdout;
  assert.match(out, /tags\[1\]\{event,tags\}:\n\s+swiped-right,"pair: sorted\(swiperId, targetId\), swiper: swiperId"/);
  assert.ok(out.indexOf('boundaries[') < out.indexOf('tags[') && out.indexOf('tags[') < out.indexOf('policies['));
  assert.doesNotMatch(run('parse', plain).stdout, /tags/);
  assert.doesNotMatch(run('parse', plain, '-f', 'json').stdout, /"tags"/);
  assert.equal(render(parse(DATING), 'eventmodel', 'svg'), render(parse(PLAIN), 'eventmodel', 'svg'));
});

test('US4: tags-on-recording warns on the recording line and adds no tags', () => {
  const declared = `event swiped-right { swiperId, targetId }\nuser -> swipe(swiperId, targetId)\n  --[always]--> [swipe-attempted { swiperId } @tags(s: swiperId)]\n  --[default]--> [swiped-right { swiperId, targetId } @tags(swiper: swiperId)]\nswiped-right { swiperId } -> w -> [match-checked { swiperId } @tags(s: swiperId)]\n`;
  const issues = found(declared, 'tags-on-recording');
  assert.deepEqual(issues.map((i) => i.line).sort(), [3, 4, 5]);
  assert.ok(issues.every((i) => i.severity === 'warn'));
  assert.equal(issues.find((i) => i.line === 4).message, 'Event "swiped-right" has @tags where it is recorded; tags are read only from the declaration. Move them to "event swiped-right" (line 1).');
  assert.equal(issues.find((i) => i.line === 3).message, 'Event "swipe-attempted" has @tags where it is recorded; tags are read only from a declaration. Declare it: event swipe-attempted { ... } @tags(...).');
  assert.equal(parse(declared).toJSON().events.find((e) => e.name === 'swiped-right').declared.tags, undefined);
  assert.deepEqual(found(DATING, 'tags-on-recording'), []);
});
